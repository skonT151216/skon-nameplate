// 리눅스에서도 exe에 아이콘·버전 정보를 넣는다 (wine 불필요)
const fs = require('fs'), path = require('path');
exports.default = async (ctx) => {
  if (ctx.electronPlatformName !== 'win32') return;
  const R = await import('resedit');
  const f = path.join(ctx.appOutDir, 'Nameplate.exe');
  const exe = R.NtExecutable.from(fs.readFileSync(f), { ignoreCert: true });
  const res = R.NtExecutableResource.from(exe);
  const ico = R.Data.IconFile.from(fs.readFileSync(path.join(__dirname, 'icon.ico')));
  const g = R.Resource.IconGroupEntry.fromEntries(res.entries)[0];
  R.Resource.IconGroupEntry.replaceIconsForResource(res.entries, g.id, g.lang, ico.icons.map(i => i.data));
  const v = R.Resource.VersionInfo.fromEntries(res.entries)[0];
  const [a, b, c] = ctx.packager.appInfo.version.split('.').map(Number);
  v.setFileVersion(a, b, c, 0); v.setProductVersion(a, b, c, 0);
  for (const l of v.getAllLanguagesForStringValues())
    v.setStringValues(l, { ProductName: '명패 만들기', FileDescription: '명패 만들기', CompanyName: 'SKON', LegalCopyright: 'SKON', OriginalFilename: 'Nameplate.exe', InternalName: 'Nameplate' });
  v.outputToResourceEntries(res.entries);
  res.outputResource(exe);
  fs.writeFileSync(f, Buffer.from(exe.generate()));
};
