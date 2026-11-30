"""Local collection fixtures: rejected input must never change accepted data."""
import contextlib
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import csv_to_json as converter
import geocode
from data_contract import UFS_ESPERADAS
from repair_geo import expurgar_cache, reparar_registros
from validate_data import validar_diretorio

HEADER = 'Nº do imóvel;UF;Cidade;Bairro;Endereço;Preço;Valor de avaliação;Desconto;Financiamento;Descrição;Modalidade de venda;Link de acesso'


def row(uf='SP', number='123', price='100.000,00', assessment='200.000,00', discount='50'):
    return ';'.join([number, uf, 'Cidade', 'Bairro', 'Rua 1', price, assessment,
                     discount, 'Sim', 'Casa, 50.00 de área privativa', 'Venda Online', ''])


def write_csv(path, rows=(), header=HEADER):
    path.write_text('Lista de Imóveis da Caixa\n' + header + '\n\n' + '\n'.join(rows) + '\n', encoding='latin-1')


def snapshot(directory):
    return {str(p.relative_to(directory)): p.read_bytes() for p in directory.rglob('*') if p.is_file()}


class CsvInputTest(unittest.TestCase):
    def parse(self, rows, header=HEADER):
        with tempfile.TemporaryDirectory() as temporary:
            path = Path(temporary) / 'SP.csv'
            write_csv(path, rows, header)
            return converter.parse_csv(str(path), 'SP')

    def test_rejects_bad_data_after_first_valid_row(self):
        invalid = [
            '456;SP;Cidade', row(number=''), row(price='abc'),
            row(assessment='NaN'), row(discount='inf'), row(discount='101'),
            row(assessment='-1'), row(uf='RJ'), row() + ';extra',
            row().rsplit(';', 1)[0], ';' * 11, row(price='1.2.3'),
            row(discount='-0,5'), '"unterminated;SP;Cidade', row(price='100000.50'), row(assessment='200000.75'),
        ]
        for bad in invalid:
            with self.subTest(bad=bad), self.assertRaises(converter.PublicacaoBloqueada):
                self.parse([row(), bad])

    def test_rejects_wrong_or_duplicate_headers(self):
        for header in [HEADER.replace('Preço', 'Outra coluna'),
                       HEADER.replace('Valor de avaliação', 'Preço'),
                       HEADER.replace('Cidade;Bairro', 'Bairro;Cidade')]:
            with self.subTest(header=header), self.assertRaises(converter.PublicacaoBloqueada):
                self.parse([row()], header)

    def test_blank_lines_unknown_numbers_and_zero_discount_are_valid(self):
        parsed = self.parse(['', '   ', row(price='', assessment='', discount='0')])
        self.assertEqual(len(parsed), 1)
        self.assertIsNone(parsed[0]['precoVenda'])
        self.assertIsNone(parsed[0]['valorAvaliacao'])
        self.assertEqual(parsed[0]['percentualDesconto'], 0)
        self.assertEqual(self.parse([]), [])

    def test_legacy_header_without_financing_is_valid(self):
        parsed = self.parse([row().replace(';Sim;', ';')], HEADER.replace(';Financiamento', ''))
        self.assertEqual(parsed[0]['precoVenda'], 100000)
        self.assertIsNone(parsed[0]['financiamento'])


class PublicationTest(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        root = Path(self.temporary.name)
        self.input, self.output, self.history = root / 'input', root / 'output', root / 'history'
        for directory in (self.input, self.output, self.history):
            directory.mkdir()
        for uf in UFS_ESPERADAS:
            write_csv(self.input / f'Lista_imoveis_{uf}.csv', [row(uf, uf + '123')])
        self.output.joinpath('accepted.json').write_bytes(b'previous public data')
        self.history.joinpath('accepted.json').write_bytes(b'previous history')
        self.patches = patch.multiple(converter, INPUT_DIR=str(self.input), OUTPUT_DIR=str(self.output),
                                     STAGING_DIR=str(self.output / '.staging'), HISTORY_DIR=str(self.history),
                                     BASELINE_TOTAL=1)
        self.patches.start()
        self.addCleanup(self.patches.stop)

    def rejected(self):
        before = snapshot(self.output), snapshot(self.history)
        with contextlib.redirect_stdout(io.StringIO()), self.assertRaises(SystemExit) as raised:
            converter.run()
        self.assertEqual(raised.exception.code, 1)
        self.assertEqual((snapshot(self.output), snapshot(self.history)), before)

    def test_missing_uf_preserves_public_and_history(self):
        self.input.joinpath('Lista_imoveis_TO.csv').unlink()
        self.rejected()

    def test_truncated_second_row_preserves_public_and_history(self):
        write_csv(self.input / 'Lista_imoveis_SP.csv', [row(), 'broken;SP;Cidade'])
        self.rejected()

    def test_invalid_header_preserves_public_and_history(self):
        write_csv(self.input / 'Lista_imoveis_SP.csv', [row()], HEADER.replace('Preço', 'Outro'))
        self.rejected()

    def test_failure_building_public_history_preserves_both_datasets(self):
        with patch.object(converter, 'build_historico_publico', side_effect=OSError('fixture I/O failure')):
            self.rejected()

    def test_success_publishes_history_for_same_collection(self):
        with contextlib.redirect_stdout(io.StringIO()):
            converter.run()
        meta = json.loads(self.output.joinpath('meta.json').read_text())
        public = json.loads(self.output.joinpath('historico.json').read_text())
        history = json.loads(self.history.joinpath('index.json').read_text())
        self.assertEqual(public['datasetRef'], meta['collectionId'])
        self.assertEqual(history['collections'][-1]['collectionId'], meta['collectionId'])
        self.assertEqual(len(public['properties']), 27)

    def test_io_failure_mid_promotion_rolls_back_both_datasets(self):
        original_replace = os.replace
        failed = False

        def replace(source, target):
            nonlocal failed
            if not failed and str(target).endswith('/history/index.json'):
                failed = True
                raise OSError('fixture failure after catalog promotion')
            return original_replace(source, target)

        with patch.object(converter.os, 'replace', side_effect=replace):
            self.rejected()

    def test_manifest_and_metadata_coverage_must_match(self):
        with contextlib.redirect_stdout(io.StringIO()):
            converter.run()
        meta_path = self.output / 'meta.json'
        meta = json.loads(meta_path.read_text())
        meta['resultadosPorUf'][1]['uf'] = meta['resultadosPorUf'][0]['uf']
        meta_path.write_text(json.dumps(meta))
        with contextlib.redirect_stdout(io.StringIO()):
            errors = validar_diretorio(str(self.output))
        self.assertTrue(any('resultadosPorUf' in error for error in errors), errors)

    def test_missing_uf_in_manifest_is_error(self):
        with contextlib.redirect_stdout(io.StringIO()):
            converter.run()
        manifest_path = self.output / 'manifest.json'
        manifest = json.loads(manifest_path.read_text())
        manifest.pop()
        manifest_path.write_text(json.dumps(manifest))
        with contextlib.redirect_stdout(io.StringIO()):
            errors = validar_diretorio(str(self.output))
        self.assertTrue(any('UFs ausentes' in error for error in errors), errors)


class GeocodeGuardTest(unittest.TestCase):
    """Ponto de bairro homônimo de outra cidade/UF nunca vira pin do grupo."""

    def setUp(self):
        # Sede fictícia de Cidade/SP em (-23.0, -46.0).
        self.lookup = {'CIDADE|SP': (-23.0, -46.0)}

    def test_haversine_sao_paulo_brasilia(self):
        dist = geocode.haversine_km(-23.55, -46.63, -15.78, -47.93)
        self.assertGreater(dist, 850)
        self.assertLess(dist, 950)

    def test_hit_compativel_rejeita_homonimo_de_outro_estado(self):
        # "Centro" resolvido em outro estado (~2000 km da sede).
        self.assertFalse(geocode.hit_compativel(-29.9, -51.0, 'Cidade', 'SP', self.lookup))
        self.assertTrue(geocode.hit_compativel(-23.01, -46.01, 'Cidade', 'SP', self.lookup))

    def test_hit_compativel_preserva_sem_referencia(self):
        # Sem centroide (região administrativa, grafia divergente): aceita,
        # nunca remove posição por falta de referência.
        self.assertTrue(geocode.hit_compativel(-29.9, -51.0, 'Outra', 'SP', self.lookup))

    def test_reparar_registros_volta_ao_centroide_sem_tocar_preco(self):
        data = [
            {'numeroImovel': '1', 'uf': 'SP', 'cidade': 'Cidade', 'bairro': 'Centro',
             'precoVenda': 100000, 'lat': -29.9, 'lng': -51.0},
            {'numeroImovel': '2', 'uf': 'SP', 'cidade': 'Cidade', 'bairro': 'Vila',
             'precoVenda': 200000, 'lat': -23.005, 'lng': -46.005,
             'geoNivel': 'bairro', 'geoOrigem': 'nominatim'},
            {'numeroImovel': '3', 'uf': 'SP', 'cidade': 'Cidade', 'bairro': 'Sítio',
             'precoVenda': 300000, 'lat': None, 'lng': None},
        ]
        reparados, grupos = reparar_registros(data, self.lookup, '2026-10-13T00:00:00Z')
        self.assertEqual(reparados, 1)
        self.assertEqual([g[0] for g in grupos], ['Centro|Cidade|SP'])
        poisoned, kept, missing = data
        self.assertEqual((poisoned['lat'], poisoned['lng']), (-23.0, -46.0))
        self.assertEqual(poisoned['geoNivel'], 'cidade')
        self.assertEqual(poisoned['geoOrigem'], 'ibge-municipios')
        self.assertEqual(poisoned['precoVenda'], 100000)
        self.assertEqual((kept['lat'], kept['lng']), (-23.005, -46.005))
        self.assertIsNone(missing['lat'])

    def test_expurgar_cache_remove_so_chave_envenenada(self):
        cache = {
            'Centro|Cidade|SP': {'lat': -29.9, 'lng': -51.0, 'nivel': 'bairro', 'origem': 'nominatim (cache legado)'},
            'Vila|Cidade|SP': {'lat': -23.005, 'lng': -46.005, 'nivel': 'bairro', 'origem': 'nominatim'},
        }
        removidas = expurgar_cache(cache, self.lookup)
        self.assertEqual(removidas, ['Centro|Cidade|SP'])
        self.assertIn('Vila|Cidade|SP', cache)

    def test_expurgar_cache_cobre_formato_legado_e_nulos(self):
        cache = {
            'Centro|Cidade|SP': [-29.9, -51.0],
            'Vila|Cidade|SP': [-23.005, -46.005],
            'Rua X|Cidade|SP': None,
        }
        removidas = expurgar_cache(cache, self.lookup)
        self.assertEqual(removidas, ['Centro|Cidade|SP'])
        self.assertIn('Vila|Cidade|SP', cache)
        self.assertIn('Rua X|Cidade|SP', cache)


class DownloadTest(unittest.TestCase):
    def run_fixture(self, missing=None, malformed=False, failure=False):
        import download_caixa
        with tempfile.TemporaryDirectory() as temporary:
            output = Path(temporary) / 'listas'
            output.mkdir()
            output.joinpath('Lista_imoveis_TO.csv').write_bytes(b'old collection')
            before = snapshot(output)

            def download(directory):
                for uf in UFS_ESPERADAS:
                    if uf != missing:
                        write_csv(Path(directory) / f'Lista_imoveis_{uf}.csv',
                                  [row(uf, uf + '123'), 'broken'] if malformed and uf == 'SP'
                                  else [row(uf, uf + '123')])
                if failure:
                    raise OSError('external download failed')

            with patch.object(download_caixa, 'OUTPUT_DIR', str(output)), \
                    patch.object(download_caixa, 'download_collection', side_effect=download, create=True), \
                    contextlib.redirect_stdout(io.StringIO()):
                status = download_caixa.run()
            if missing or malformed or failure:
                self.assertEqual(status, 1)
                self.assertEqual(snapshot(output), before)
            else:
                self.assertEqual(status, 0)
                self.assertEqual(len(snapshot(output)), 27)
                self.assertNotEqual(output.joinpath('Lista_imoveis_TO.csv').read_bytes(), b'old collection')

    def test_download_failure_returns_nonzero_preserving_previous_collection(self):
        self.run_fixture(failure=True)

    def test_missing_uf_cannot_reuse_old_csv(self):
        self.run_fixture(missing='TO')

    def test_downloaded_malformed_row_cannot_replace_collection(self):
        self.run_fixture(malformed=True)

    def test_complete_download_replaces_collection(self):
        self.run_fixture()
