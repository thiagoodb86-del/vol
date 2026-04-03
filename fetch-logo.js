import https from 'https';

https.get('https://voltim.com.br/', {
  headers: {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
  }
}, (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    const match = data.match(/src="([^"]*logo[^"]*)"/i);
    if (match) {
      console.log('LOGO_URL:', match[1]);
    } else {
      console.log('Logo not found');
    }
  });
}).on('error', err => console.error(err));
