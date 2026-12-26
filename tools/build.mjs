import {build} from 'esbuild'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const testing=process.argv.includes('--test')
const bundle=await build({entryPoints:['web/start.js'],bundle:true,minify:true,write:false,format:'iife',target:'es2022',
  legalComments:'none',define:{__TEST__:String(testing)},loader:{'.wasm':'binary'}})
const style=await build({entryPoints:['web/style.css'],bundle:true,minify:true,write:false,loader:{'.ttf':'dataurl','.webp':'dataurl'}})
const licenses=await Promise.all(['cinzel','dmsans','three'].map(id=>readFile('art/'+id+'-LICENSE.txt','utf8')))
let html=await readFile('web/index.html','utf8')
for(const [key,value] of Object.entries({STYLE:style.outputFiles[0].text,SCRIPT:bundle.outputFiles[0].text,LICENSES:licenses.join('\n\n')})){
  html=html.replace('/*%'+key+'%*/',()=>value.replaceAll(/<\/script/gi,'<\\/script'))
}
await mkdir('dist',{recursive:true})
const output=path.resolve('dist',testing?'Test.html':'Vesperfall.html')
await writeFile(output,html)
console.log('Built',output,(Buffer.byteLength(html)/1048576).toFixed(2),'MiB')
