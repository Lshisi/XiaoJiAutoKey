#!/usr/bin/env python3
"""Request one FluxToken concept or reference edit and download its original PNG."""
import argparse
import getpass
import json
import subprocess
import time
from pathlib import Path
from urllib.parse import quote

MODEL = 'gpt-image-2.6-sunburst'
API = 'https://api.fluxtoken.ai/v1/images'


def request(key, endpoint, payload=None):
    result = subprocess.run(
        ['curl', '-q', '--silent', '--show-error', '--max-time', '120', '--header', '@-',
         *(['--json', json.dumps(payload)] if payload is not None else []),
         '--write-out', '\n%{http_code}', API + endpoint],
        input=f'Authorization: Bearer {key}\n'.encode('utf-8'), capture_output=True)
    if result.returncode:
        raise SystemExit(f'请求中断（curl {result.returncode}）。已收到任务号时，请用同一任务号继续查询。')
    body, _, code = result.stdout.rpartition(b'\n')
    status = code.decode('ascii')
    if not status.startswith('2'):
        detail = body.decode('utf-8-sig', errors='replace').replace(key, '***')
        raise SystemExit(f'FluxToken HTTP {status}\n{detail[:800]}')
    try:
        return json.loads(body)
    except (UnicodeDecodeError, json.JSONDecodeError):
        raise SystemExit(f'FluxToken HTTP {status}，响应正文无法解析为 JSON。') from None


def upload_reference(key, image):
    slot = request(key, '/upload-url', {'content_type': 'image/png', 'size': image.stat().st_size})
    # The signed storage URL accepts just the image bytes, without the FluxToken key.
    upload = subprocess.run(
        ['curl', '-q', '--silent', '--show-error', '--fail', '--max-time', '120', '--proto', '=https',
         '--header', 'Content-Type: image/png', '--upload-file', str(image), '--config', '-'],
        input=('url = ' + json.dumps(slot['upload_url']) + '\n').encode('utf-8'), capture_output=True)
    if upload.returncode:
        raise SystemExit(f'参考图 {image.name} 上传失败（curl {upload.returncode}）。')
    return {'image_url': slot['image_url']}


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('--brief', type=Path, required=True)
    args.add_argument('--name', required=True)
    args.add_argument('--size', default='1024x1024', help='请求画布尺寸，例如 2048x2048 连续帧图集')
    args.add_argument('--image', type=Path, action='append', default=[])
    args.add_argument('--mask', type=Path, help='透明区域为编辑范围的 PNG 蒙版，需与第一张参考同尺寸')
    args.add_argument('task', nargs='?', help='仅查询已提交的任务，不再次生成')
    options = args.parse_args()
    key = getpass.getpass('FluxToken API Key（输入时隐藏）：').strip()
    if not key:
        raise SystemExit('需要 FluxToken API Key。')
    task = options.task
    if not task:
        fields = dict(model=MODEL, n=1, size=options.size, quality='high', output_format='png', background='transparent',
                      prompt=options.brief.read_text(encoding='utf-8'))
        if options.image:
            fields['images'] = [upload_reference(key, image) for image in options.image]
            if options.mask:
                fields['mask'] = upload_reference(key, options.mask)
            job = request(key, '/edits/async', payload=fields)
        else:
            job = request(key, '/generations/async', payload=fields)
        task = job['task_id']
    print(f'FluxToken 任务号 {task}。中断后可将任务号作为脚本参数继续。', flush=True)
    while True:
        job = request(key, '/tasks/' + quote(task, safe=''))
        if job['status'] == 'completed':
            break
        if job['status'] != 'processing':
            raise SystemExit(f'{job["status"]}（任务 {task}）\n{str(job.get("error", ""))[:800].replace(key, "***")}')
        time.sleep(3)
    url = job.get('image_url') or job['result']['data'][0]['url']
    output = Path.home() / 'Downloads' / (options.name + '-' + quote(task, safe='') + '.png')
    # The result is served from storage, which never receives the API key.
    subprocess.run(['curl', '-q', '--fail', '--silent', '--show-error', '--location',
                    '--proto', '=https', '--proto-redir', '=https', '--max-time', '180',
                    '--remove-on-error', '--output', str(output), '--', url], check=True)
    print(f'候选母稿已保存到 {output}')


if __name__ == '__main__':
    main()
