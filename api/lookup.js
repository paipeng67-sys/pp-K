function first(xml, tag) {
  const match = xml.match(new RegExp(`<${tag}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/${tag}>`));
  return match?.[1]?.replace(/<[^>]+>/g, '').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&').trim() || '';
}

module.exports = async function handler(req, res) {
  const q = String(req.query.q || '').trim();
  if (!q) return res.status(400).json({ error: 'missing_query' });
  if (!process.env.KRDICT_API_KEY) return res.status(503).json({ error: 'dictionary_not_configured' });

  try {
    const search = new URL('https://krdict.korean.go.kr/api/search');
    search.search = new URLSearchParams({ key: process.env.KRDICT_API_KEY, q, method: 'exact', translated: 'y', trans_lang: '11', num: '10' });
    const xml = await fetch(search).then(r => { if (!r.ok) throw new Error(`dictionary ${r.status}`); return r.text(); });
    const item = xml.match(/<item>([\s\S]*?)<\/item>/)?.[1];
    if (!item) return res.status(404).json({ error: 'not_found' });
    const targetCode = first(item, 'target_code');
    let detail = '';
    if (targetCode) {
      const view = new URL('https://krdict.korean.go.kr/api/view');
      view.search = new URLSearchParams({ key: process.env.KRDICT_API_KEY, q: targetCode, method: 'target_code', translated: 'y', trans_lang: '11' });
      detail = await fetch(view).then(r => r.ok ? r.text() : '');
    }
    const exampleBlock = detail.match(/<example_info>([\s\S]*?)<\/example_info>/)?.[1] || '';
    const meaning = first(item, 'trans_word') || first(item, 'trans_dfn') || first(item, 'definition');
    return res.setHeader('Cache-Control', 's-maxage=86400').status(200).json({
      word: first(item, 'word') || q,
      pronunciation: first(item, 'pronunciation') || q,
      pos: first(item, 'pos'),
      meaning,
      example: first(exampleBlock, 'example'),
      exampleZh: first(exampleBlock, 'translation'),
      source: 'krdict'
    });
  } catch (error) {
    return res.status(502).json({ error: 'lookup_failed', message: error.message });
  }
};
