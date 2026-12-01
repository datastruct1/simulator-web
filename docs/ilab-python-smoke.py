"""Official public sandbox only. Run from the repository: python docs/ilab-python-smoke.py"""
from hashlib import md5
import json
from pathlib import Path
import time
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
from uuid import uuid4

BASE = 'http://39.105.173.29/open/api/v2/'

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def request(endpoint, query, payload=None):
    options = {} if payload is None else dict(data=json.dumps(payload).encode('utf-8'), headers={'Content-Type': 'application/json'}, method='POST')
    req = Request(BASE + endpoint + '?' + urlencode(query), **options)
    try:
        response = build_opener(NoRedirect()).open(req, timeout=15)
    except HTTPError as error:
        response = error
    with response:
        try:
            data = json.load(response)
        except ValueError:
            data = {}
        return response.status, data if isinstance(data, dict) else {}


def main():
    template = Path(__file__).resolve().parent.parent / '.env.ilab.example'
    conf = dict(line.split('=', 1) for line in template.read_text(encoding='utf-8').splitlines() if '=' in line and not line.lstrip().startswith('#'))
    if conf['ILAB_APPID'] != '10000':
        raise SystemExit('Only public test APPID 10000 is supported.')
    link = input('Paste the fresh official test URL or ?ticket=...: ').strip()
    tickets = parse_qs(urlsplit(link).query).get('ticket', [])
    if len(tickets) != 1:
        raise SystemExit('Expected exactly one ticket in the URL query.')
    ticket = tickets[0]
    signature = md5((ticket + '10000' + conf['ILAB_SECRET']).encode()).hexdigest().upper()
    http, auth = request('token', dict(ticket=ticket, appid='10000', signature=signature))
    token, username = auth.get('access_token'), auth.get('un')
    print(json.dumps(dict(stage='token', http=http, code=auth.get('code'), has_token=bool(token), has_user=bool(username))))
    if http != 200 or auth.get('code') != 0 or not token or not username:
        return 2
    # Intentionally submit only an unfinished protocol sample, not a real completed experiment.
    end = time.time_ns() // 1_000_000
    origin = 'python_sandbox_' + uuid4().hex
    payload = dict(username=username, appid='10000', title='接口连通公测课程页', childProjectTitle='Python 公测联调样例', status=2, originId=origin, score=0,
                   startTime=end-1000, endTime=end, timeUsed=1, steps=[dict(seq=1, title='Python sandbox protocol sample', startTime=end-1000, endTime=end, timeUsed=1, expectTime=0, maxScore=0, score=0, repeatCount=1, evaluation='Sandbox sample only', scoringModel='Not scored')],
                   ai_data=dict(ai_call_count=0, ai_models_used=[], ai_usage_scenarios=[]))
    print(json.dumps(dict(stage='upload_attempt', originId=origin, status=2)), flush=True)
    http, result = request('data_upload', {'access_token': token}, payload)
    ident = result.get('id')
    if not (type(ident) is int or isinstance(ident, str) and ident and len(ident) <= 128 and ident.replace('-', '').replace('_', '').isalnum()):
        ident = None
    print(json.dumps(dict(stage='data_upload', http=http, code=result.get('code'), id=ident, originId=origin)))
    return 0 if http == 200 and result.get('code') == 0 and ident is not None else 3


if __name__ == '__main__':
    try:
        raise SystemExit(main())
    except (URLError, TimeoutError, OSError) as error:
        print(json.dumps(dict(error_type=type(error).__name__)))
        raise SystemExit(4)
