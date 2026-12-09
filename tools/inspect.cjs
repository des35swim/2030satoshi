// Print the size (metres) and piece names of every packed model.
const path=require('path'),fs=require('fs');
const {NodeIO}=require('@gltf-transform/core');const {ALL_EXTENSIONS}=require('@gltf-transform/extensions');
const {getBounds}=require('@gltf-transform/functions');
(async()=>{const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);const dir=path.join(__dirname,'..','assets','models');
const out={};
for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.glb')).sort()){const doc=await io.read(path.join(dir,f));const sc=doc.getRoot().listScenes()[0];
const b=getBounds(sc);const s=b.max.map((v,i)=>+(v-b.min[i]).toFixed(2));
const nodes=doc.getRoot().listNodes().filter(n=>n.getMesh());
const row={size:s,min:b.min.map(v=>+v.toFixed(2)),mats:doc.getRoot().listMaterials().map(m=>m.getAlphaMode()[0]+(m.getDoubleSided()?'2':'1')).join('')};
if(nodes.length>1)row.pieces=nodes.map(n=>{const nb=getBounds(n);return n.getName()+' '+nb.max.map((v,i)=>+(v-nb.min[i]).toFixed(1)).join('x')+' @'+nb.min.map((v,i)=>+((v+nb.max[i])/2).toFixed(1)).join(',')});
out[f.replace('.glb','')]=row;console.log(f.padEnd(36),JSON.stringify(row.size),row.mats,row.pieces?('\n   '+row.pieces.join('\n   ')):'');}
fs.writeFileSync(path.join(dir,'_sizes.json'),JSON.stringify(out,null,1));})();
