#!/usr/bin/env python3
"""MSD1 SD02 — the metadata-only universe and inventory (PROTOCOL.md §3). No market data is read here.

Sources of metadata: SD01's inventory (security-discovery01/results/inventory/inventory.csv: names, classes, statuses of
the 93 local entries), and the fund/issuer facts below (names, product structure, exposure, approximate inception),
compiled from general product knowledge before any SD02 data were acquired; every inception is verified later against
the acquired data (actual first session) and the observed value is the one used.

  python3 -I -B tools/multi-security-d1-pool/sd02/universe.py <repoRoot>
"""
import csv, json, os, sys

SD = 'research/multi-security-d1-pool/security-discovery02'
SD01 = 'research/multi-security-d1-pool/security-discovery01'

# Locals with canonical minute files whose SD01 status was BLOCKED only because no bounded D24 view existed.
LOCAL_RECOVERED = {
    'GDXJ': ('VanEck Junior Gold Miners ETF', 'index equity ETF', 'gold miners (junior)', 'G-GOLDMINERS'),
    'OIH': ('VanEck Oil Services ETF', 'index equity ETF', 'energy services', 'G-ENERGY'),
    'XLRE': ('Real Estate Select Sector SPDR Fund', 'index equity ETF', 'real estate (REITs)', ''),
}
# SD01 BLOCKED Stooq-only names, re-acquired as raw daily SIP bars (Alpaca).
STOOQ_RECOVERED = {
    'AAPL': ('Apple Inc.', 'single stock (common)', 'mega-cap technology', 'G-MEGACAP'),
    'AMD': ('Advanced Micro Devices, Inc.', 'single stock (common)', 'semiconductors', 'G-MEGACAP'),
    'AMZN': ('Amazon.com, Inc.', 'single stock (common)', 'mega-cap consumer/cloud', 'G-MEGACAP'),
    'GOOGL': ('Alphabet Inc. Class A', 'single stock (common)', 'mega-cap communication', 'G-MEGACAP'),
    'META': ('Meta Platforms, Inc. (ticker FB until 2022-06-08)', 'single stock (common)', 'mega-cap communication', 'G-MEGACAP'),
    'NVDA': ('NVIDIA Corporation', 'single stock (common)', 'semiconductors', 'G-MEGACAP'),
    'SCHG': ('Schwab U.S. Large-Cap Growth ETF', 'index equity ETF', 'US large-cap growth', 'G-LCGROWTH'),
    'SOXX': ('iShares Semiconductor ETF', 'index equity ETF', 'semiconductors', 'G-SEMI'),
    'SPY': ('SPDR S&P 500 ETF Trust', 'index equity ETF (unit investment trust)', 'US large-cap blend (S&P 500)', 'G-SP500'),
    'VOO': ('Vanguard S&P 500 ETF', 'index equity ETF', 'US large-cap blend (S&P 500)', 'G-SP500'),
    'VUG': ('Vanguard Growth ETF', 'index equity ETF', 'US large-cap growth', 'G-LCGROWTH'),
}
# New names (metadata-based selection; exposure gaps of SD01 NEXT §3 and the SD02 brief §3). (name, type, exposure,
# overlap group, approximate inception from product knowledge, gap filled)
NEW = {
    'XLC': ('Communication Services Select Sector SPDR Fund', 'index equity ETF', 'communication services', '', '2018-06', 'sector gap'),
    'FDN': ('First Trust Dow Jones Internet Index Fund', 'index equity ETF', 'US internet', '', '2006-06', 'industry gap'),
    'KWEB': ('KraneShares CSI China Internet ETF', 'index equity ETF', 'China internet', 'G-CHINA', '2013-07', 'single-country thematic'),
    'CIBR': ('First Trust NASDAQ Cybersecurity ETF', 'index equity ETF', 'cybersecurity software', 'G-SOFTWARE', '2015-07', 'software peer'),
    'SIL': ('Global X Silver Miners ETF', 'index equity ETF', 'silver miners', 'G-SILVER', '2010-04', 'silver miners gap'),
    'LIT': ('Global X Lithium & Battery Tech ETF', 'index equity ETF', 'lithium / battery materials', '', '2010-07', 'industrial metals / thematic'),
    'PICK': ('iShares MSCI Global Metals & Mining Producers ETF', 'index equity ETF', 'global metals & mining', 'G-METALS', '2012-01', 'industrial metals gap'),
    'ITA': ('iShares U.S. Aerospace & Defense ETF', 'index equity ETF', 'aerospace & defense', '', '2006-05', 'industry gap'),
    'JETS': ('U.S. Global Jets ETF', 'index equity ETF', 'airlines', 'G-TRANSPORT', '2015-04', 'industry gap'),
    'IAI': ('iShares U.S. Broker-Dealers & Securities Exchanges ETF', 'index equity ETF', 'capital markets / brokers', 'G-FIN', '2006-05', 'financials sub-industry'),
    'URA': ('Global X Uranium ETF', 'index equity ETF', 'uranium', '', '2010-11', 'uranium gap'),
    'ICLN': ('iShares Global Clean Energy ETF', 'index equity ETF', 'clean energy', 'G-CLEAN', '2008-06', 'thematic gap'),
    'TAN': ('Invesco Solar ETF', 'index equity ETF', 'solar', 'G-CLEAN', '2008-04', 'thematic gap'),
    'IHI': ('iShares U.S. Medical Devices ETF', 'index equity ETF', 'medical devices', 'G-HEALTH', '2006-05', 'healthcare sub-industry'),
    'USO': ('United States Oil Fund, LP', 'commodity futures fund (commodity pool, unleveraged)', 'WTI crude oil futures', 'G-ENERGY', '2006-04', 'commodity-linked'),
    'UNG': ('United States Natural Gas Fund, LP', 'commodity futures fund (commodity pool, unleveraged)', 'natural gas futures', '', '2007-04', 'commodity-linked'),
    'AMLP': ('Alerian MLP ETF', 'index equity ETF', 'midstream energy MLPs', 'G-ENERGY', '2010-08', 'energy sub-industry'),
    'DBA': ('Invesco DB Agriculture Fund', 'commodity futures fund (commodity pool, unleveraged)', 'agricultural futures', 'G-COMMOD', '2007-01', 'commodity-linked'),
    'EWG': ('iShares MSCI Germany ETF', 'index equity ETF', 'Germany', 'G-EUROPE', '1996-03', 'single-country'),
    'EWU': ('iShares MSCI United Kingdom ETF', 'index equity ETF', 'United Kingdom', 'G-EUROPE', '1996-03', 'single-country'),
    'EWT': ('iShares MSCI Taiwan ETF', 'index equity ETF', 'Taiwan', '', '2000-06', 'single-country'),
    'EWC': ('iShares MSCI Canada ETF', 'index equity ETF', 'Canada', '', '1996-03', 'single-country'),
    'EWA': ('iShares MSCI Australia ETF', 'index equity ETF', 'Australia', '', '1996-03', 'single-country'),
    'EWH': ('iShares MSCI Hong Kong ETF', 'index equity ETF', 'Hong Kong', 'G-CHINA', '1996-03', 'single-country'),
    'EZA': ('iShares MSCI South Africa ETF', 'index equity ETF', 'South Africa', '', '2003-02', 'single-country (EM)'),
    'ARKK': ('ARK Innovation ETF', 'actively managed equity ETF', 'disruptive-innovation growth', '', '2014-10', 'thematic / active'),
    'PAVE': ('Global X U.S. Infrastructure Development ETF', 'index equity ETF', 'US infrastructure', '', '2017-03', 'thematic (short history)'),
}
# Considered and not selected (metadata reasons; no data acquired or read).
NOT_SELECTED = {
    # near-identical exposure to an analyzed name (alias / same or near-same index)
    'VNQ': ('DUPLICATE (exposure)', 'US REITs: near-identical exposure to XLRE (analyzed from local minute data)'),
    'IYR': ('DUPLICATE (exposure)', 'US real estate: near-identical exposure to XLRE'),
    'MDY': ('DUPLICATE (exposure)', 'S&P MidCap 400: same index as IJH (analyzed)'),
    'IVV': ('DUPLICATE (exposure)', 'S&P 500: same index as SPY and VOO (both analyzed, labelled near-identical)'),
    'DIA': ('DUPLICATE (exposure)', 'Dow 30 large-cap blend: high overlap with SPY/VOO'),
    'GLDM': ('DUPLICATE (exposure)', 'physical gold: same exposure as GLD/IAU (analyzed)'),
    'SGOL': ('DUPLICATE (exposure)', 'physical gold: same exposure as GLD/IAU'),
    'SIVR': ('DUPLICATE (exposure)', 'physical silver: same exposure as SLV (analyzed)'),
    'VTI': ('DUPLICATE (exposure)', 'US total market: near-identical to SPY/VOO'),
    'MCHI': ('DUPLICATE (exposure)', 'China large/mid cap: high overlap with FXI (analyzed) and KWEB'),
    'KBWB': ('DUPLICATE (exposure)', 'US banks: high overlap with KBE (analyzed)'),
    'XAR': ('DUPLICATE (exposure)', 'aerospace & defense: overlap with ITA (selected)'),
    'XSD': ('DUPLICATE (exposure)', 'semiconductors (equal weight): overlap with SMH/SOXX; lower turnover expected'),
    'SKYY': ('DUPLICATE (exposure)', 'cloud software: overlap with IGV/CIBR'),
    'HACK': ('DUPLICATE (exposure)', 'cybersecurity: same exposure as CIBR (selected)'),
    'SILJ': ('DUPLICATE (exposure)', 'junior silver miners: overlap with SIL; lower turnover expected'),
    'URNM': ('DUPLICATE (exposure)', 'uranium miners: overlap with URA; inception 2019 (short history)'),
    'XES': ('DUPLICATE (exposure)', 'oil & gas equipment: overlap with OIH; lower turnover expected'),
    'VTV': ('DUPLICATE (exposure)', 'US large-cap value: overlap with IWD (analyzed)'),
    'SCHD': ('DUPLICATE (exposure)', 'US dividend: overlap with VIG (analyzed)'),
    'BND': ('DUPLICATE (exposure)', 'US aggregate bonds: same exposure as AGG (analyzed)'),
    # expected inadequate liquidity for a $100k one-slot proxy (no data acquired)
    'CPER': ('NOT SELECTED (liquidity expected low)', 'copper futures fund; expected median turnover well below $10M'),
    'PPLT': ('NOT SELECTED (liquidity expected low)', 'platinum trust; expected median turnover below $10M'),
    'SLX': ('NOT SELECTED (liquidity expected low)', 'steel producers; expected median turnover below $10M'),
    'IAK': ('NOT SELECTED (liquidity expected low)', 'US insurance; expected median turnover below $10M (KIE already analyzed)'),
    'IWC': ('NOT SELECTED (liquidity expected low)', 'US micro-cap; expected median turnover near $10M'),
    'EIDO': ('NOT SELECTED (liquidity expected low)', 'Indonesia; expected low turnover'),
    'TUR': ('NOT SELECTED (liquidity expected low)', 'Turkey; expected low turnover'),
    'EPOL': ('NOT SELECTED (liquidity expected low)', 'Poland; expected low turnover'),
    'BOTZ': ('NOT SELECTED (overlap / later inception)', 'robotics & AI thematic; inception 2016-09, overlap with tech/semis'),
    # owner-rule exclusions (product type)
    'COPX': ('EXCLUDED (owner decision)', 'COPX permanently excluded from MSD1 research (A04C/SD01/SD02 briefs); metadata only, no file opened'),
    'BTCUSDT': ('EXCLUDED (crypto)', 'crypto pair, non-US-listed, incompatible currency/venue; not opened'),
    'IBIT': ('EXCLUDED (crypto)', 'spot bitcoin ETF: crypto exposure excluded by the brief'),
    'BITO': ('EXCLUDED (crypto)', 'bitcoin futures ETF: crypto exposure excluded by the brief'),
    'TQQQ': ('EXCLUDED (leveraged)', 'leveraged ETF excluded by the brief'),
    'SOXL': ('EXCLUDED (leveraged)', 'leveraged ETF excluded by the brief'),
    'NUGT': ('EXCLUDED (leveraged)', 'leveraged ETF excluded by the brief'),
    'JNUG': ('EXCLUDED (leveraged)', 'leveraged ETF excluded by the brief'),
    'LABU': ('EXCLUDED (leveraged)', 'leveraged ETF excluded by the brief'),
    'SQQQ': ('EXCLUDED (inverse)', 'inverse ETF excluded by the brief'),
    'SH': ('EXCLUDED (inverse)', 'inverse ETF excluded by the brief'),
    'VXX': ('NOT SELECTED (structure)', 'volatility-futures ETN: structural roll decay and repeated reverse splits make price-recovery discovery inapplicable'),
    'UVXY': ('EXCLUDED (leveraged)', 'leveraged volatility product excluded by the brief'),
}
# Overlap groups of analyzed names (labels only; never exclusions). Near-identical = same or near-same index.
NEAR_IDENTICAL = [('SPY', 'VOO'), ('GLD', 'IAU'), ('EEM', 'IEMG'), ('XLU', 'VPU'), ('VGT', 'XLK'), ('SMH', 'SOXX'),
                  ('IWF', 'VUG'), ('IWF', 'SCHG'), ('VUG', 'SCHG'), ('VOOG', 'IWF')]
LOCAL_GROUPS = {'GDX': 'G-GOLDMINERS', 'GLD': 'G-GOLD', 'IAU': 'G-GOLD', 'SLV': 'G-SILVER', 'KBE': 'G-BANKS', 'KRE': 'G-BANKS',
                'XLF': 'G-FIN', 'IBB': 'G-BIOTECH', 'XBI': 'G-BIOTECH', 'XLV': 'G-HEALTH', 'ITB': 'G-HOMEBUILD',
                'XHB': 'G-HOMEBUILD', 'XLU': 'G-UTIL', 'VPU': 'G-UTIL', 'EEM': 'G-EM', 'IEMG': 'G-EM', 'FXI': 'G-CHINA',
                'IGV': 'G-SOFTWARE', 'XLE': 'G-ENERGY', 'XOP': 'G-ENERGY', 'TLT': 'G-TREAS-LONG', 'EDV': 'G-TREAS-LONG',
                'USMV': 'G-MINVOL', 'SPLV': 'G-MINVOL', 'IWM': 'G-SMALL', 'IJR': 'G-SMALL', 'IWN': 'G-SMALL',
                'VGT': 'G-TECH', 'XLK': 'G-TECH', 'QQQ': 'G-TECH', 'SMH': 'G-SEMI', 'IWF': 'G-LCGROWTH',
                'VOOG': 'G-LCGROWTH', 'MTUM': 'G-LCGROWTH', 'ILF': 'G-LATAM', 'EWZ': 'G-LATAM', 'EWW': 'G-LATAM',
                'VGK': 'G-EUROPE', 'EFA': 'G-EUROPE', 'XME': 'G-METALS', 'IYT': 'G-TRANSPORT', 'DBC': 'G-COMMOD',
                'RSP': 'G-SP500', 'MSFT': 'G-MEGACAP', 'TSLA': 'G-MEGACAP'}
OVERLAP_SAMPLE = ('AGG', 'DE', 'DIS', 'GDX', 'ITB', 'IYT', 'QQQ', 'SLV', 'TSLA', 'VGT', 'XLE', 'XLF')
REFERENCE = ('DE', 'DIS', 'GDX', 'ITB', 'IYT', 'VGT')


def main():
    root = os.path.abspath(sys.argv[1])
    sd01 = {r['symbol']: r for r in csv.DictReader(open(os.path.join(root, SD01, 'results', 'inventory', 'inventory.csv')))
            if r['status'] == 'ANALYZE'}
    rows = []
    for sym in sorted(sd01):
        r = sd01[sym]
        cls = r['assetClass']
        note = ''
        if sym == 'GDX':
            cls, note = 'equity (commodity-linked: gold miners)', 'SD02 classification normalization: SD01 listed GDX under commodity / precious metals; it is an equity ETF of gold miners (SD01 results unchanged)'
        rows.append({'symbol': sym, 'plannedStatus': 'ANALYZE', 'source': 'MINUTE-LOCAL', 'assetType': r['assetType'],
                     'assetClass': cls, 'name': r['name'], 'exposure': '', 'overlapGroup': LOCAL_GROUPS.get(sym, ''),
                     'inceptionMeta': '≤ 2016-01-04 (local file from 2016-01-04)', 'origin': 'SD01 analyzed (67)', 'note': note,
                     'reference': sym in REFERENCE, 'overlapSample': sym in OVERLAP_SAMPLE})
    for sym, (name, typ, expo, grp) in LOCAL_RECOVERED.items():
        rows.append({'symbol': sym, 'plannedStatus': 'ANALYZE', 'source': 'MINUTE-LOCAL', 'assetType': typ,
                     'assetClass': 'equity', 'name': name, 'exposure': expo, 'overlapGroup': grp,
                     'inceptionMeta': '≤ 2016-01-04 (local file)', 'origin': 'SD01 BLOCKED (no D24 view) → recovered under SD02 full-history authorization',
                     'note': '', 'reference': False, 'overlapSample': False})
    for sym, (name, typ, expo, grp) in STOOQ_RECOVERED.items():
        rows.append({'symbol': sym, 'plannedStatus': 'ANALYZE', 'source': 'DAILY-ALPACA', 'assetType': typ,
                     'assetClass': 'equity', 'name': name, 'exposure': expo, 'overlapGroup': grp,
                     'inceptionMeta': '≤ 2016-01-04', 'origin': 'SD01 BLOCKED (Stooq-only, incompatible adjustment) → raw SIP daily',
                     'note': '', 'reference': False, 'overlapSample': False})
    for sym, (name, typ, expo, grp, inc, gap) in NEW.items():
        cls = 'commodity futures' if 'commodity' in typ else 'equity'
        rows.append({'symbol': sym, 'plannedStatus': 'ANALYZE', 'source': 'DAILY-ALPACA', 'assetType': typ,
                     'assetClass': cls, 'name': name, 'exposure': expo, 'overlapGroup': grp, 'inceptionMeta': inc,
                     'origin': f'SD02 new (metadata selection: {gap})', 'note': '', 'reference': False, 'overlapSample': False})
    for sym, (status, reason) in NOT_SELECTED.items():
        rows.append({'symbol': sym, 'plannedStatus': status, 'source': '', 'assetType': '', 'assetClass': '', 'name': '',
                     'exposure': '', 'overlapGroup': '', 'inceptionMeta': '', 'origin': 'considered (SD02 metadata)',
                     'note': reason, 'reference': False, 'overlapSample': False})
    # SD01 DUPLICATE aliases (Stooq copies of analyzed canonical files) stay duplicates.
    for r in csv.DictReader(open(os.path.join(root, SD01, 'results', 'inventory', 'inventory.csv'))):
        if r['status'].startswith('DUPLICATE'):
            rows.append({'symbol': r['symbol'] + ' (Stooq copy)', 'plannedStatus': 'DUPLICATE (alias)', 'source': '',
                         'assetType': '', 'assetClass': '', 'name': '', 'exposure': '', 'overlapGroup': '', 'inceptionMeta': '',
                         'origin': 'SD01 DUPLICATE', 'note': 'Stooq daily copy of an analyzed canonical minute file; not opened',
                         'reference': False, 'overlapSample': False})
    analyze = [r for r in rows if r['plannedStatus'] == 'ANALYZE']
    out = {
        'kind': 'MSD1 SD02 universe (metadata only; frozen before any SD02 market-data acquisition)',
        'counts': {'ANALYZE': len(analyze), 'MINUTE-LOCAL': sum(1 for r in analyze if r['source'] == 'MINUTE-LOCAL'),
                   'DAILY-ALPACA': sum(1 for r in analyze if r['source'] == 'DAILY-ALPACA'),
                   'considered_not_analyzed': len(rows) - len(analyze)},
        'nearIdentical': NEAR_IDENTICAL, 'overlapSample': list(OVERLAP_SAMPLE), 'reference': list(REFERENCE),
        'rows': rows,
    }
    os.makedirs(os.path.join(root, SD, 'inputs'), exist_ok=True)
    with open(os.path.join(root, SD, 'inputs', 'UNIVERSE.json'), 'w') as f:
        json.dump(out, f, indent=1, ensure_ascii=False)
        f.write('\n')
    cols = list(rows[0].keys())
    os.makedirs(os.path.join(root, SD, 'results', 'inventory'), exist_ok=True)
    with open(os.path.join(root, SD, 'results', 'inventory', 'universe-planned.csv'), 'w', newline='') as f:
        w = csv.DictWriter(f, cols, lineterminator='\n')
        w.writeheader()
        w.writerows(rows)
    print(json.dumps(out['counts']))


if __name__ == '__main__':
    main()
