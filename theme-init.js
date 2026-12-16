(()=>{
 let preference;
 try{preference=localStorage.getItem('galpi_theme');}catch{}
 const theme=preference==='dark'||preference==='light'
  ?preference:globalThis.matchMedia?.('(prefers-color-scheme: dark)')?.matches?'dark':'light';
 document.documentElement.dataset.theme=theme;
 document.querySelector('meta[name="theme-color"]')?.setAttribute('content',theme==='dark'?'#0f1624':'#f7f9fd');
})();
