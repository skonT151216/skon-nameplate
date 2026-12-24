const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
const v = require('../package.json').version, w = 'C:\\Program Files (x86)\\NSIS\\makensis.exe';
execFileSync(fs.existsSync(w) ? w : 'makensis', ['-V2', `-DVERSION=${v}`, path.join(__dirname, 'installer.nsi')], { stdio: 'inherit' });
