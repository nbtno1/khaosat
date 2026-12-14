const fs = require('node:fs');
const path = require('node:path');
const root = __dirname;
const version = fs.readFileSync(path.join(root, 'active.txt'), 'utf8').trim();
if (!/^[a-zA-Z0-9_-]{1,60}$/.test(version)) throw Error('Invalid release');
if (process.env.MONGODB_URI && !/^mongodb(?:\+srv)?:\/\//.test(process.env.MONGODB_URI)) throw Error("Invalid DB configuration");
if (!process.env.MONGODB_URI || !process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32 ||
    !process.env.SMTP_ENCRYPTION_KEY || process.env.SMTP_ENCRYPTION_KEY.length < 32 ||
    process.env.SMTP_ENCRYPTION_KEY === process.env.AUTH_SECRET ||
    !process.env.APP_PUBLIC_URL?.startsWith('https://') ||
    new URL(process.env.APP_PUBLIC_URL).hostname.endsWith('.invalid') ||
    /REPLACE|khaosat_admin_demo/i.test(process.env.MONGODB_URI) ||
    process.env.ADMIN_DEMO_LOCAL === 'true') throw Error('Invalid production settings');
process.env.NODE_ENV = 'production';
process.env.HOSTNAME = '127.0.0.1';
process.env.PORT = '3000';
const release = path.join(root, 'releases', version);
process.chdir(release);
const manifest = JSON.parse(fs.readFileSync(path.join(release, 'manifest.json'), 'utf8'));
const sha = file => require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex');
if (manifest.version !== version || manifest.demo || !manifest.files.length) throw Error('Invalid production release');
for (const file of manifest.files) {
  if (sha(path.resolve(file.name)) !== file.sha256) throw Error('Release checksum failed: ' + file.name);
}
process.env.KHAOSAT_RELEASE_ID = version;
if (process.argv.includes('--check')) {
  const { MongoClient } = require(require.resolve('mongoose', { paths: [release] })).mongo;
  const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  (async () => {
    try {
      await client.connect();
      await client.db().command({ping: 1});
      if (!await client.db().collection('users').findOne({role:'TECHNICAL_ADMIN',isActive:true},{projection:{_id:1}}))
        throw Error();
      console.log('DB and initial administrator ready');
    } catch {console.error('DB readiness failed'); process.exitCode = 1;}
    finally { await client.close(); }
  })();
} else {
  require(path.resolve('cluster.cjs'));
}
