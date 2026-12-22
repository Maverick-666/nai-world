// 对独立发布目录执行。海报与游戏共用会话，打开海报只预取公共模块。
const fs=require('node:fs'), path=require('node:path')
const {createHash}=require('node:crypto')
const {execFileSync}=require('node:child_process')
const site=path.resolve(process.argv[2])
if(site===path.resolve(__dirname,'..'))throw Error('请传入发布目录')
for(const name of ['assets/inbox','.git','.wrangler','.dev.vars','tests','node_modules']){
 if(fs.existsSync(path.join(site,name)))throw Error('发布目录混入开发文件 '+name)
}
const page=path.join(site,'index.html')
const html=fs.readFileSync(page,'utf8')
if(!html.includes('import("./js/main.js?'))throw Error('需要未打包的启动页')
// 浅湾三段脚本只在进入该场景时使用。合并进同一响应，减少移动网络往返。
const bay=path.join(site,'js/octopus-panorama.html')
if(fs.existsSync(bay)){
 const packed=fs.readFileSync(bay,'utf8').replace(/<script src="(octopus-(?:audio|bay|model)\.js)"><\/script>/g,(_,file)=>
  '<script>\n'+fs.readFileSync(path.join(site,'js',file),'utf8').replace(/<\/script/gi,'<\\/script')+'\n</script>')
 fs.writeFileSync(bay,packed)
}

// 仅对随内容换址的全景页使用长缓存。保留原来的相对资源路径和开发入口。
const fingerprint=text=>createHash('sha256').update(text).digest('hex').slice(0,16)
const scenes={}
for(const file of fs.readdirSync(path.join(site,'js')).filter(f=>f.endsWith('-panorama.html'))){
 const content=fs.readFileSync(path.join(site,'js',file),'utf8').replace(/<meta charset="utf-8">/i,'$&<base href="/js/">')
 if(!content.includes('<base href="/js/">'))throw Error('全景页缺少相对资源基址 '+file)
 const dir='assets/start/'+fingerprint(content)
 fs.mkdirSync(path.join(site,dir),{recursive:true})
 fs.writeFileSync(path.join(site,dir,file),content)
 scenes[file.replace('-panorama.html','')]=dir+'/'+file.slice(0,-5)
}

// 海报、进度条和重试按钮的样式随首页送达。余下的静态界面随主程序执行，预取失败仍能重试。
const css=path.join(site,'css/style.css')
const min=execFileSync('esbuild',['--loader=css','--minify','--charset=utf8'],{input:fs.readFileSync(css)}).toString()
fs.writeFileSync(css,min)
const styles=min.replaceAll('../assets/','assets/')
const split=styles.indexOf('.toolbar{')
const start=html.indexOf('<main class="app">'),end=html.indexOf('<script async src="js/startupTheme.js">')
if(split<0||start<0||end<=start)throw Error('请检查海报与游戏界面的分界')
const layout='const style=document.createElement("style");style.textContent='+JSON.stringify(styles.slice(split))+
 ';document.head.append(style);document.getElementById("startupGate").insertAdjacentHTML("afterend",'+JSON.stringify(html.slice(start,end))+');'
const ui='assets/start/layout-'+fingerprint(layout)+'.js'
fs.writeFileSync(path.join(site,ui),layout)
const boot=path.join(site,'js/start-entry.js')
fs.writeFileSync(boot,'import "/'+ui+'";import "./main.js"')
const styled=(html.slice(0,start)+html.slice(end)).replace(/<link rel="stylesheet" href="css\/style\.css[^"]*" \/>/,()=>
 '<style>'+styles.slice(0,split)+'</style>')
const meta=path.join(site,'start-meta.json')
execFileSync('esbuild',['main=js/start-entry.js','js/session.js','--external:/assets/start/*',
 '--define:__NAI_SCENES__='+JSON.stringify(scenes),'--bundle','--format=esm','--splitting',
 '--target=es2020','--minify','--charset=utf8','--outdir=assets/start','--entry-names=[name]-[hash]','--metafile='+meta],{cwd:site,stdio:'inherit'})
const {outputs}=JSON.parse(fs.readFileSync(meta))
fs.unlinkSync(meta)
fs.unlinkSync(boot)
const entry=name=>Object.keys(outputs).find(file=>outputs[file].entryPoint==='js/'+name+'.js')
const main=entry('start-entry'),session=entry('session')
const shared=outputs[main].imports.filter(i=>i.kind==='import-statement').map(i=>i.path)
shared.push(session)
const preload=shared.map(file=>'  <link rel="modulepreload" href="'+file+'" />').join('\n')
fs.writeFileSync(page,styled.replace('</head>',preload+'\n</head>')
 .replace(/import\("\.\/js\/main\.js\?[^"]+"\)/,'import("./'+main+'")')
 .replace('import("./js/session.js")','import("./'+session+'")'))
// 仅在灰度联测时生成，不在游戏中加载测速脚本。
if(process.argv.includes('--network-check')){
 const check=fs.readFileSync(path.join(__dirname,'network-check.html'),'utf8')
 fs.writeFileSync(path.join(site,'network-check.html'),check.replace('__MAIN__',main).replace('__BAY__',scenes.octopus))
}
