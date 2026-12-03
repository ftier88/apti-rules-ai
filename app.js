(() => {
  const fileInput = document.getElementById('pdfFile');
  const fileName = document.getElementById('fileName');
  const loadStatus = document.getElementById('loadStatus');
  const question = document.getElementById('question');
  const searchBtn = document.getElementById('searchBtn');
  const results = document.getElementById('results');
  let pages = [];
  if (window.pdfjsLib) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  }

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files && fileInput.files[0];
    pages = [];
    searchBtn.disabled = true;
    results.className = 'results empty';
    results.textContent = 'PDF를 등록하고 안건을 입력한 뒤 검색하세요.';
    if (!file) return;
    fileName.textContent = file.name;
    if (!window.pdfjsLib) {
      loadStatus.textContent = 'PDF 처리 라이브러리를 불러오지 못했습니다. 인터넷 연결을 확인하세요.';
      return;
    }
    loadStatus.textContent = 'PDF를 읽는 중입니다…';
    try {
      const data = new Uint8Array(await file.arrayBuffer());
      const pdf = await pdfjsLib.getDocument({data}).promise;
      for (let n = 1; n <= pdf.numPages; n++) {
        const page = await pdf.getPage(n);
        const content = await page.getTextContent();
        const text = content.items.map(item => item.str).join(' ').replace(/\s+/g, ' ').trim();
        pages.push({number:n, text});
      }
      const usable = pages.filter(p => p.text.length > 0).length;
      loadStatus.textContent = `총 ${pdf.numPages}페이지 중 텍스트가 추출된 페이지 ${usable}개를 읽었습니다.`;
      searchBtn.disabled = usable === 0;
      if (usable === 0) loadStatus.textContent += ' 스캔 이미지형 PDF일 수 있어 OCR이 필요합니다.';
    } catch (err) {
      loadStatus.textContent = 'PDF를 읽지 못했습니다: ' + err.message;
    }
  });

  function termsFrom(text) {
    const stop = new Set(['그리고','그런데','어떻게','무엇인가요','가능한가요','필요한가요','관련','검토','해주세요','대해서','경우에는','있는지','있나요','인가요','합니까','해야','하는','합니다','대한','공동주택','관리규약']);
    const words = (text.match(/[가-힣]{2,}|[A-Za-z0-9]{2,}/g) || []);
    return [...new Set(words.filter(w => !stop.has(w)))].slice(0, 18);
  }
  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }
  searchBtn.addEventListener('click', () => {
    const q = question.value.trim();
    if (!q || !pages.length) return;
    const terms = termsFrom(q);
    const ranked = pages.map(p => {
      const lower = p.text.toLowerCase();
      const score = terms.reduce((sum,t) => sum + (lower.split(t.toLowerCase()).length - 1), 0);
      return {...p, score};
    }).filter(p => p.score > 0).sort((a,b) => b.score - a.score).slice(0, 12);
    results.className = 'results';
    if (!ranked.length) {
      results.innerHTML = '<p>입력한 안건과 일치하는 단어를 찾지 못했습니다. 수당, 의결, 회의, 계약 등 핵심 단어를 짧게 입력해 보세요.</p>';
      return;
    }
    results.innerHTML = ranked.map(p => {
      const snippet = p.text.length > 900 ? p.text.slice(0,900) + '…' : p.text;
      return `<article class="result"><div class="result-head"><span>관련 페이지</span><span class="page">PDF ${p.number}쪽 · 일치 단어 ${p.score}회</span></div><p class="snippet">${escapeHtml(snippet)}</p></article>`;
    }).join('');
  });
})();
