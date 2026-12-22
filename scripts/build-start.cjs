// 对独立发布目录执行。海报与游戏共用会话，打开海报只预取公共模块。
const fs=require('node:fs'), path=require('node:path')
const {execFileSync}=require('node:child_process')
const site=path.resolve(process.argv[2])
if(site===path.resolve(__dirname,'..'))throw Error('请传入发布目录')
for(const name of ['assets/inbox','.git','.wrangler','.dev.vars','tests','node_modules']){
 if(fs.existsSync(path.join(site,name)))throw Error('发布目录混入开发文件 '+name)
}
const page=path.join(site,'index.html')
const html=fs.readFileSync(page,'utf8')
if(!html.includes('import("./js/main.js?'))throw Error('需要未打包的启动页')
const meta=path.join(site,'start-meta.json')
execFileSync('esbuild',['js/main.js','js/session.js','--bundle','--format=esm','--splitting',
 '--target=es2020','--minify','--charset=utf8','--outdir=assets/start','--entry-names=[name]-[hash]','--metafile='+meta],{cwd:site,stdio:'inherit'})
const {outputs}=JSON.parse(fs.readFileSync(meta))
fs.unlinkSync(meta)
const entry=name=>Object.keys(outputs).find(file=>outputs[file].entryPoint==='js/'+name+'.js')
const main=entry('main'),session=entry('session')
const shared=outputs[main].imports.filter(i=>i.kind==='import-statement').map(i=>i.path)
shared.push(session)
const preload=shared.map(file=>'  <link rel="modulepreload" href="'+file+'" />').join('\n')
const css=path.join(site,'css/style.css')
fs.writeFileSync(css,execFileSync('esbuild',['--loader=css','--minify','--charset=utf8'],{input:fs.readFileSync(css)}))
// 把主样式随页面送达，弱网下 CSS 独立请求失败也不会露出未排版的操作区。
const styled=html.replace(/<link rel="stylesheet" href="css\/style\.css[^"]*" \/>/,()=>
 '<style>'+fs.readFileSync(css,'utf8').replaceAll('../assets/','assets/')+'</style>')
fs.writeFileSync(page,styled.replace('</head>',preload+'\n</head>')
 .replace(/import\("\.\/js\/main\.js\?[^"]+"\)/,'import("./'+main+'")')
 .replace('import("./js/session.js")','import("./'+session+'")'))
// 浅湾三段脚本只在进入该场景时使用。合并进同一响应，减少移动网络往返。
const bay=path.join(site,'js/octopus-panorama.html')
if(fs.existsSync(bay)){
 const packed=fs.readFileSync(bay,'utf8').replace(/<script src="(octopus-(?:audio|bay|model)\.js)"><\/script>/g,(_,file)=>
  '<script>\n'+fs.readFileSync(path.join(site,'js',file),'utf8').replace(/<\/script/gi,'<\\/script')+'\n</script>')
 fs.writeFileSync(bay,packed)
}

// 仅在灰度联测时生成，不在游戏中加载测速脚本。
if(process.argv.includes('--network-check')){
 const check=fs.readFileSync(path.join(__dirname,'network-check.html'),'utf8')
 fs.writeFileSync(path.join(site,'network-check.html'),check.replace('__MAIN__',main))
}
