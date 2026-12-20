(() => { let mode='light';try {mode=localStorage.getItem('kla_theme')||'light';}catch{} document.documentElement.dataset.theme=mode==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):mode; })();

