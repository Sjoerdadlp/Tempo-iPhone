"""Bouwt de varianten van versie 1 uit v1-template.html.
Per variant: welke elementen hoe gebouwd worden (data-b), door welke agent (a),
in welke volgorde (o), met welke vertraging (d) en de engine-instellingen."""
import json, re

def attrs(spec):
    fx, *rest = spec.split()
    out = f' data-b="{fx}"'
    for kv in rest:
        k, v = kv.split('=')
        out += f' data-{ {"a": "a", "o": "o", "d": "d", "after": "after"}[k] }="{v}"'
    return out

def dots(colors):
    return ''.join(f'<b style="background:{c}"></b>' for c in colors)

V = {
  'versie-1a.html': dict(
    built='Deze pagina werd net gebouwd door twee agents.',
    count='twee',
    engine=dict(speed=0.85, curve=0.18, rest=120, ripple=False, cps=38, typeMax=1500, exit='fade', linger=500,
                agents=[dict(name='Ontwerper', color='#e4002b'), dict(name='Schrijver', color='#0b8a5a')]),
    plan=dict(field='paint a=0 o=-1', inbox='box a=0', mail2='drag a=0', card='box a=0', ok='pop a=0',
              h1='type a=1 o=-1', step4='type a=1',
              live='fade d=600', lead='fade d=1600', cta='fade d=1900')),
  'versie-1b.html': dict(
    built='Zo werkt het: de agent bereidt voor, jij keurt goed.',
    count=None,
    engine=dict(speed=1, curve=0.2, rest=110, ripple=True, cps=50, typeMax=1200, exit='fade', linger=700,
                agents=[dict(name='Offerte-agent', color='#121212'), dict(name='Jij', color='#2342e8')]),
    plan=dict(h1='fade d=0', lead='fade d=250', cta='fade d=500', built='fade d=750', live='fade d=300',
              inbox='box a=0', mail2='drag a=0', card='box a=0', step2='type a=0', step3='type a=0', step4='type a=0',
              draft='box a=0', ok='pop a=0', okbtn='click a=1 after=all')),
  'versie-1c.html': dict(
    built='Deze pagina werd net gebouwd door drie agents.',
    count='drie',
    engine=dict(speed=1, curve=0.12, rest=80, ripple=True, cps=55, typeMax=1100, exit='fly', linger=300,
                agents=[dict(name='Planner', color='#2342e8'), dict(name='Bouwer', color='#121212'), dict(name='Schrijver', color='#0b8a5a')]),
    plan=dict(logo='pop a=0 o=-2', navbtn='pop a=1 o=-2',
              field='paint a=0 o=-1', live='pop a=0', inbox='box a=0', mail2='drag a=0',
              card='box a=1', step3='type a=1', step4='type a=1', ok='pop a=1',
              h1='type a=2', lead='box a=2', cta='pop a=2', built='box a=2')),
}

tpl = open('v1-template.html', encoding='utf-8').read()
for name, v in V.items():
    s = tpl
    cols = [a['color'] for a in v['engine']['agents']]
    s = s.replace('{{BUILT}}', v['built']).replace('{{DOTS}}', dots(cols))
    s = s.replace('{{CONFIG}}', json.dumps(dict(engine=v['engine'], count=v['count']), ensure_ascii=False))
    s = re.sub(r'\{\{(\w+)\}\}', lambda m: attrs(v['plan'][m.group(1)]) if m.group(1) in v['plan'] else '', s)
    open(name, 'w', encoding='utf-8').write(s)
    print(name, 'ok')
