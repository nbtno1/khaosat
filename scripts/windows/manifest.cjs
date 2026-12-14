const fs=require("node:fs");
const path=require("node:path");
const crypto=require("node:crypto");
const [dir,version,mode]=process.argv.slice(2);
const files=[];
function scan(folder){
  for(const entry of fs.readdirSync(folder,{withFileTypes:true})){
    const file=path.join(folder,entry.name);
    if(entry.isSymbolicLink())throw Error("Unexpected symlink");
    if(entry.isDirectory()){scan(file);continue;}
    if(/^(\.env|.*\.(env|pem|key|pfx)$)/i.test(entry.name))throw Error("Unexpected secret file");
    files.push({name:path.relative(dir,file),sha256:crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex")});
  }
}
scan(dir);
const build=fs.readFileSync(path.join(dir,'.next','BUILD_ID'),'utf8').trim();
fs.writeFileSync(path.join(dir,"manifest.json"),JSON.stringify({version,build,demo:mode!=="production",files},null,2),{flag:'wx'});
console.log("Checksummed",files.length,"files");
