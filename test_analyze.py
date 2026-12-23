import json
import threading
import unittest
from urllib.request import urlopen, Request
from urllib.error import HTTPError
from http.server import ThreadingHTTPServer
from pathlib import Path
from analyze import profile
from app import Handler

class AnalysisTests(unittest.TestCase):
    def test_fixture(self):
        r = profile(b'group,amount\n"Study, practice",0\nA,\nA,\nB,5\n')
        self.assertEqual((r["rows"],r["missing"],r["duplicates"]),(4,2,1))
        self.assertEqual(r["profiles"][1]["min"],0)
        self.assertEqual(r["profiles"][1]["mean"],2.5)
    def test_header_only(self):
        r = profile(b'a,b\n')
        self.assertEqual((r['rows'],r['missing_pct']), (0,0))
        self.assertEqual(r['profiles'][0]['type'],'empty')
    def test_outlier(self):
        r = profile(b'num\n1\n1\n1\n1\n100\n')
        self.assertEqual(r['outlier_flags'],1)
    def test_correlation(self):
        r = profile(b'a,b\n1,3\n2,6\n3,9\n4,\n')
        self.assertEqual(r['correlations'][0]['r'],1)
        self.assertEqual(r['correlations'][0]['pairs'],3)
    def test_ragged_bad_headers(self):
        for raw in [b'a,b\n1\n',b'a,a\n1,2', b'']:
            with self.assertRaises(ValueError):
                profile(raw)
    def test_nonfinite_label_bom(self):
        r = profile(b'\xef\xbb\xbfamount\nNA\n0\nInfinity\n')
        self.assertEqual(r['profiles'][0]['type'],'text')
        self.assertEqual(r['missing'],0)
    def test_sample(self):
        r=profile(Path('sample.csv').read_bytes())
        self.assertEqual((r['rows'],r['columns'],r['missing'],r['duplicates']), (14,5,3,1))

class ApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
        threading.Thread(target=cls.server.serve_forever,daemon=True).start()
        cls.base='http://127.0.0.1:'+str(cls.server.server_port)
    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
    def test_endpoints(self):
        with urlopen(self.base+'/') as res:
            self.assertIn(b'Data Detective',res.read())
        with urlopen(self.base+'/api/sample') as res:
            self.assertEqual(json.load(res)['rows'],14)
        with urlopen(Request(self.base+'/api/analyze',data=b'x\n0\n1\n')) as res:
            self.assertEqual(json.load(res)['rows'],2)
        with self.assertRaises(HTTPError) as cm:
            urlopen(Request(self.base+'/api/analyze',data=b'a,b\n1\n'))
        self.assertEqual(cm.exception.code,400)

if __name__=='__main__':
    unittest.main()
