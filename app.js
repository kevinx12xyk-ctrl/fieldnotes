'use strict';
let KEYS={},explanations={};
function loadKeys(file){const bin=atob(file.p||'');const bytes=Uint8Array.from(bin,c=>c.charCodeAt(0));const raw=JSON.parse(new TextDecoder().decode(bytes));for(const id of Object.keys(raw)){const k=raw[id];KEYS[id]={correct:k.correct,reference:k.reference,source:k.source}}}
function checkAnswer(id,value){if(typeof value!=='string'||!value.trim()||value.length>12000)return null;const k=KEYS[id];if(!k)return null;const q=((data&&data.questions)||[]).find(x=>x.id===id);if(k.correct!==null){if(!q||!q.options.some((_,i)=>String(i)===value))return null;const reference=(typeof k.reference==='string'&&k.reference.length<=2&&q)?q.options[k.correct]:k.reference;return{correct:String(k.correct)===value,reference,source:k.source,explanation:explanations[id]}}return{correct:null,reference:k.reference,source:k.source,explanation:explanations[id]}}

const themeToggle=document.querySelector('#theme-toggle');
themeToggle.checked=document.documentElement.dataset.theme==='dark';
themeToggle.addEventListener('change',()=>{const dark=themeToggle.checked;if(dark)document.documentElement.dataset.theme='dark';else delete document.documentElement.dataset.theme;try{localStorage.setItem('fieldnotes.theme',dark?'dark':'light')}catch{}});
const root=document.querySelector('main');
const fmt=n=>String(n).padStart(2,'0');
const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
let data,state={},persistent=true;
try{state=JSON.parse(localStorage.getItem('fieldnotes.v1')||'{}')||{}}catch{persistent=false}
function save(){try{localStorage.setItem('fieldnotes.v1',JSON.stringify(state))}catch{persistent=false}}
const items=n=>data.questions.filter(q=>q.lesson===n);
const count=qs=>qs.filter(q=>state[q.id]?.result).length;
let query='';
let exam=null;
const termsOf=()=>query.trim().toLowerCase().split(/\s+/).filter(Boolean);
const termRe=(terms,flags)=>new RegExp(terms.map(t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),flags);
function markify(text,terms){
 const s=String(text??'');
 if(!terms.length||!s)return esc(s);
 const re=termRe(terms,'gi');let out='',last=0,m;
 while((m=re.exec(s))){
  if(!m[0].length){re.lastIndex++;continue}
  out+=esc(s.slice(last,m.index))+'<mark class="hit">'+esc(m[0])+'</mark>';
  last=m.index+m[0].length;
 }
 return out+esc(s.slice(last));
}
function excerpt(text,terms,max=520){
 const s=String(text??'');
 if(s.length<=max)return markify(s,terms);
 const m=termRe(terms,'i').exec(s);
 const start=Math.max(0,(m?m.index:0)-120);
 return (start>0?'…':'')+markify(s.slice(start,start+max),terms)+(start+max<s.length?'…':'');
}
function searchIndex(terms){
 const groups=[];let paraCount=0;
 data.lessons.forEach(l=>{
  const head=[l.title,l.zh,l.headingZh].join(' ').toLowerCase();
  const titleHit=terms.every(t=>head.includes(t));
  const secs=[];
  l.sections.forEach((row,idx)=>{
   const fields=[['原文 · 标题',row[0]],['原文 · 正文',row[1]],['中文 · 标题',row[2]],['中文 · 译文',row[3]]];
   if(!terms.every(t=>fields.map(f=>String(f[1]??'')).join('\n').toLowerCase().includes(t)))return;
   paraCount++;
   secs.push({idx,shown:fields.filter(f=>terms.some(t=>String(f[1]??'').toLowerCase().includes(t)))});
  });
  if(titleHit||secs.length)groups.push({lesson:l,titleHit,secs});
 });
 return {groups,paraCount};
}
function searchBox(){
 return '<section class="find"><div class="findlabel">检索知识点 / SEARCH</div><div class="findrow"><input id="q" type="search" autocomplete="off" spellcheck="false" value="'+esc(query)+'" placeholder="输入关键词：integrity、charisma、团队、授权…（空格分隔多个词则需同时命中）"><button type="button" class="findclear">清除</button></div><p class="findhint">在 '+data.lessons.length+' 个单元的讲义正文（英文原文 + 中文译文）与单元标题里检索，命中的文字标红。</p><div class="chips" id="chips"><span>试试</span><button type="button" data-q="integrity">integrity</button><button type="button" data-q="charisma">charisma</button><button type="button" data-q="vision">vision</button><button type="button" data-q="resilience">resilience</button><button type="button" data-q="团队">团队</button><button type="button" data-q="授权">授权</button></div><div id="results" class="results"></div></section>';
}
function runSearch(){
 const box=root.querySelector('#results'),dir=root.querySelector('#directory'),chips=root.querySelector('#chips');
 if(!box)return;
 const terms=termsOf();
 if(!terms.length){box.innerHTML='';if(dir)dir.style.display='';if(chips)chips.style.display='';return}
 if(dir)dir.style.display='none';
 const found=searchIndex(terms);
 if(!found.groups.length){if(chips)chips.style.display='';box.innerHTML='<p class="noresult">没有命中「'+esc(query.trim())+'」。试试下面的关键词，或换英文原词（integrity / charisma / task / vision）。</p>';return}
 if(chips)chips.style.display='none';
 box.innerHTML='<div class="searchmeta"><span>命中 <b>'+found.groups.length+'</b> 个单元 · <b>'+found.paraCount+'</b> 处段落</span><span>'+terms.map(t=>'<code>'+esc(t)+'</code>').join(' ')+'</span></div>'+found.groups.map(g=>{
  const l=g.lesson;
  return '<article class="hitlesson"><header><div><div class="num">LESSON '+fmt(l.id)+'</div><h3>'+esc(l.title)+'</h3><div class="zh">'+esc(l.zh)+'</div></div><a class="open" href="#/notes/'+l.id+'">打开本课 →</a></header>'+(g.titleHit&&!g.secs.length?'<p class="titlehit">命中单元标题：'+esc(l.headingZh||l.zh)+'</p>':'')+g.secs.map(s=>'<div class="hitpara"><div class="where">'+s.shown.map(f=>f[0]).join(' / ')+'</div>'+s.shown.map(f=>'<p>'+excerpt(f[1],terms)+'</p>').join('')+'</div>').join('')+'</article>';
 }).join('');
}
function wireSearch(){
 const input=root.querySelector('#q');
 if(!input)return;
 let timer;
 input.addEventListener('input',()=>{query=input.value;clearTimeout(timer);timer=setTimeout(runSearch,150)});
 const clear=root.querySelector('.findclear');
 if(clear)clear.addEventListener('click',()=>{query='';input.value='';runSearch();input.focus()});
 root.querySelectorAll('#chips [data-q]').forEach(b=>b.addEventListener('click',()=>{query=b.dataset.q;input.value=query;runSearch();input.focus()}));
 input.addEventListener('keydown',e=>{if(e.key==='Escape'){query='';input.value='';runSearch()}});
 runSearch();
}
function artwork(){
 let lines='';
 for(let k=0;k<62;k++){
  const radius=10+k*5.8,pts=[];
  for(let j=0;j<=150;j++){const a=j*Math.PI/75,v=radius*(1+.13*Math.sin(3*a+.3)+.074*Math.cos(5*a+k*.023)+.048*Math.sin(7*a-k*.018));pts.push((320+v*Math.cos(a)*1.28+.19*radius).toFixed(1)+','+(168+v*Math.sin(a)*.74-.19*radius).toFixed(1))}
  lines+='<polygon points="'+pts.join(' ')+'" fill="none" stroke="'+(k%5===0?'#d6cd8d':'#88a783')+'" stroke-opacity="'+(k%5===0?'.73':'.46')+'" stroke-width="'+(k%5===0?'1.3':'.8')+'"/>'
 }
 return '<svg class="atlas" viewBox="0 0 600 340" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="fade"><stop stop-color="black"/><stop offset=".30" stop-color="white"/></linearGradient><mask id="m"><rect width="600" height="340" fill="url(#fade)"/></mask></defs><g mask="url(#m)">'+lines+'<path d="M138 310 Q258 280 252 236T319 168" fill="none" stroke="#e9ac70" stroke-width="2" stroke-dasharray="4 5"/><circle cx="319" cy="168" r="5" fill="#f4d296"/><circle cx="319" cy="168" r="10" fill="none" stroke="#f4d296"/></g></svg>'
}
function tabs(mode,n=''){const tail=n?'/'+n:'';return '<div class="seg"><a class="'+(mode==='notes'?'on':'')+'" href="#/notes'+tail+'">知识点</a><a class="'+(mode==='work'?'on':'')+'" href="#/work'+tail+'">Worksheet</a></div>'}
function examGuide(){
 const topics=[['理解领导力','Understanding Leadership','1',[1,2,3]],['领导力特质','Traits','2',[4,5,6]],['任务与关系','Task and Relationships','5',[11,12]],['领导技能','Skills','6',[7]],['优势','Strengths','3',[14,16,18]],['PPT 设计与小组展示','PPT Design & Group Presentation','',[19]],['图片引用、文内引用与参考文献','Referencing & Bibliography','',[15]]];
 return '<section class="exam-guide" aria-labelledby="exam-guide-title"><div class="guide-heading"><div><div class="kicker">MIDTERM STUDY GUIDE</div><h2 id="exam-guide-title">期中考试复习范围</h2></div><p>根据考试复习指南整理 · 点击课程序号复习</p></div><div class="guide-grid">'+topics.map(([zh,en,chapter,lessons])=>'<div class="guide-item"><div><strong>'+esc(zh)+'</strong><small>'+esc(en)+(chapter?' · 教材第 '+chapter+' 章':'')+'</small></div><div class="guide-lessons" aria-label="课程序号">'+lessons.map(n=>'<a href="#/notes/'+n+'" aria-label="复习 Lesson '+n+'">'+n+'</a>').join('')+'</div></div>').join('')+'</div></section>'
}
function quizGuide(){
 return '<section class="exam-guide" aria-labelledby="quiz4-title"><div class="guide-heading"><div><div class="kicker">QUIZ 4 · CHAPTER 11</div><h2 id="quiz4-title">Managing Conflict · 冲突管理</h2></div><p>Lesson 28 &amp; 29 · 先辨认分歧，再选择应对方式</p></div><div class="links"><a class="btn" href="#/notes/28">28 冲突成因</a> <a class="btn" href="#/notes/29">29 解决策略</a> <a class="btn gold" href="#/quiz4">Quiz 4 专项模拟卷 →</a></div></section>' + '<section class="exam-guide" aria-labelledby="quiz3-guide-title"><div class="guide-heading"><div><div class="kicker">QUIZ 3 · CHAPTER 7</div><h2 id="quiz3-guide-title">Creating a Vision · 创建愿景</h2></div><p>复习范围为 Chapter 7 / Lesson 27</p></div><div class="links"><a class="btn" href="#/notes/27">复习知识点</a> <a class="btn" href="#/work/27">原题 Worksheet</a> <a class="btn gold" href="#/quiz3">Quiz 3 专项模拟卷 →</a></div></section>'
}
function home(mode,landing){
 root.innerHTML=(landing?'<section class="hero">'+artwork()+'<div class="copy"><div class="eyebrow">PSYC 150 · LEADERSHIP</div><h1>Leadership<br><em>Fieldnotes</em></h1><h2>领导力研习室</h2><div class="links"><a class="btn gold" href="#/notes">阅读知识点 ↗</a><a class="btn ghost" href="#/work">练习 Worksheet →</a><a class="btn gold" href="#/exam">生成模拟卷</a></div></div></section>':'')+quizGuide()+examGuide()+searchBox()+'<div id="directory"><div class="sectionhead"><div><div class="kicker">LESSON DIRECTORY</div><h2>课程目录</h2></div>'+tabs(mode)+'</div><div class="stats"><span>'+data.lessons.length+' 个单元</span><span class="track"><i style="width:'+100*count(data.questions)/data.questions.length+'%"></i></span><span>已核对 '+count(data.questions)+' / '+data.questions.length+' 题</span></div><div class="grid">'+data.lessons.map(l=>{const qs=items(l.id);return '<a class="lesson" href="#/'+mode+'/'+l.id+'"><div class="num">LESSON '+fmt(l.id)+'</div><h3>'+esc(l.zh)+'</h3><div class="en">'+esc(l.title)+'</div><div class="low"><span>'+(mode==='work'?'已核对 '+count(qs)+' / '+qs.length+' 题':l.sections.length+' 个知识点')+'</span><span class="go">↗</span></div></a>'}).join('')+'</div></div>';wireSearch()
}
function sourceLabel(id){const q=data.questions.find(x=>x.id===id);return q?(q.extension?'Lesson '+q.lesson+' 课件延伸题':'Worksheet '+q.lesson):'课程参考资料'}
function feedback(r,id){
 if(!r)return '';const title=r.correct===null?'参考答案 · 自行核对':r.correct?'回答正确':'回答错误 · 查看答案';const note=explanations[id]||r.explanation||'';
 return '<div class="feedback '+(r.correct===false?'wrong':'')+'"><b>'+title+'</b><p><strong>参考答案：</strong>'+esc(r.reference)+'</p>'+(note?'<p><strong>参考说明：</strong>'+esc(note)+'</p>':'')+'<small>来源：'+esc(sourceLabel(id))+'</small></div>'
}

function choiceButtons(q,selected='',multiple=false){
 return '<fieldset class="choices"><legend class="sr-only">'+(multiple?'Select one or more answers':'Choose one answer')+'</legend>'+q.options.map((o,k)=>'<label class="choice"><input type="'+(multiple?'checkbox':'radio')+'" name="answer-'+esc(q.id)+'" value="'+k+'" '+(String(k)===selected?'checked':'')+'><span><b aria-hidden="true">'+String.fromCharCode(65+k)+'</b><span>'+esc(o)+'</span></span></label>').join('')+'</fieldset>'
}
function question(q,j,origin=""){
 const s=state[q.id]||{};let control;
 if(q.options.length)control=choiceButtons(q,s.value);
 else control='<textarea aria-label="Answer for question '+j+'" maxlength="12000" placeholder="Write your answer in English…" required>'+esc(s.value||'')+'</textarea>';
 return '<form class="q" data-id="'+q.id+'"><div class="num">QUESTION '+fmt(j)+(origin?' · '+esc(origin):'')+'</div><div class="prompt">'+esc(q.prompt)+'</div>'+control+'<button type="submit">Check answer</button><div class="response" aria-live="polite">'+feedback(s.result,q.id)+'</div></form>'
}
const diagrams={
  '7/Administrative skills':['skills.png','Three categories and nine core leadership skills','三类九项核心领导技能。来源：Worksheet 9，Figure 6.1。'],
  '16/Performance · energy · use':['capp.png','CAPP model comparing performance, energy and frequency of use','据 Lesson 16 绘制。先看表现和能量，再比较使用频率。'],
  '18/Jobs: resilience and vision':['jobs.jpg','Steve Jobs with the original Macintosh','乔布斯与初代 Macintosh。图片取自 Lesson 18，第 12 页（课件署名 @explaining.tech）。']
};
function reading(lesson,[title,body,titleZh,bodyZh]){
  const image=diagrams[lesson+'/'+title];
  const figure=image?'<figure class="concept-figure"><img loading="lazy" src="'+image[0]+'" alt="'+esc(image[1])+'"><figcaption>'+esc(image[2])+'</figcaption></figure>':'';
  return '<article class="reading"><h2 lang="en">'+esc(title)+'</h2><div class="section-zh">'+esc(titleZh)+'</div><p lang="en">'+esc(body)+'</p><p class="translation">'+esc(bodyZh)+'</p>'+figure+'</article>'
}
function jobsLink(){
  return '<aside class="practice-link"><div><strong>Steve Jobs 专练</strong><small>4 道课堂原题 · 4 道课件延伸简答</small></div><a class="btn" href="#/jobs">开始专练 →</a></aside>'
}
function jobs(){
  const qs=data.jobsPractice.map(id=>data.questions.find(q=>q.id===id));
  root.innerHTML='<div class="detail"><a class="back" href="#/work/18">← Lesson 18 Worksheet</a><div class="detailtop"><div class="kicker">LESSON 18 / MIDTERM</div><h1>Steve Jobs</h1><p class="title-zh">史蒂夫·乔布斯案例专练</p><a class="back" href="#/notes/18">阅读本课知识点 →</a></div><p class="help" id="progress"></p>'+qs.map((q,i)=>question(q,i+1,q.extension?'Lesson 18 extension':'Worksheet 18 · Q'+q.id.split('-')[1])).join('')+'</div>';
  updateProgress(qs)
}
function refreshProgress(){
  const forms=[...root.querySelectorAll('form[data-id]')];
  updateProgress(forms.map(f=>({id:f.dataset.id})))
}
function detail(mode,l){
 const qs=items(l.id).filter(q=>!q.extension),index=data.lessons.indexOf(l),prev=data.lessons[index-1],next=data.lessons[index+1];
 root.innerHTML='<div class="detail"><a class="back" href="#/'+mode+'">← 返回课程目录</a><div class="detailtop"><div class="kicker">PSYC 150 / LESSON '+fmt(l.id)+'</div><h1 lang="en">'+esc(l.title)+'</h1><p class="title-zh">'+esc(l.headingZh)+'</p>'+tabs(mode,l.id)+'</div>'+(l.id===18?jobsLink():[28,29].includes(l.id)?'<p><a class="btn gold" href="#/quiz4">Quiz 4 专项模拟卷 →</a></p>':l.id===27?'<p><a class="btn gold" href="#/quiz3">Quiz 3 专项模拟卷 →</a></p>':'')+(mode==='notes'?l.sections.map(row=>reading(l.id,row)).join('')+'<a class="btn" href="#/work/'+l.id+'">进入本课 Worksheet →</a>':'<p class="help" id="progress"></p>'+(l.id===9?'<figure class="q"><img src="skills.png" alt="Core leadership skills model: administrative, interpersonal and conceptual skills"></figure>':'')+qs.map((q,i)=>question(q,i+1)).join(''))+'<div class="next">'+(prev?'<a href="#/'+mode+'/'+prev.id+'">← Lesson '+fmt(prev.id)+'</a>':'<span></span>')+(next?'<a href="#/'+mode+'/'+next.id+'">Lesson '+fmt(next.id)+' →</a>':'')+'</div></div>';
 updateProgress(qs)
}
function shuffled(list){const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function examPage(scope='all'){
 const quiz4=scope==='quiz4';
 const quiz3=scope==='quiz3';
 const bank=data.questions.filter(q=>quiz4?[28,29].includes(q.lesson):quiz3?q.lesson===27:!q.extension);
 const mc=bank.filter(q=>q.options.length),short=bank.filter(q=>!q.options.length);
 if(exam&&exam.scope!==scope)exam=null;
 const sizes=quiz3||quiz4?[10,20]:[20,40];
 root.innerHTML='<div class="detail"><a class="back" href="#/">← 返回首页</a><div class="detailtop"><div class="kicker">'+(quiz4?'QUIZ 4 · CHAPTER 11':quiz3?'QUIZ 3 · CHAPTER 7':'PRACTICE EXAM')+'</div><h1>'+(quiz4?'Quiz 4 · Managing Conflict':quiz3?'Quiz 3 · Creating a Vision':'随机模拟卷')+'</h1><p class="title-zh">'+(quiz4?'Lesson 28 & 29 · 三份课堂练习和情境延伸题。每卷另含 1 道简答或讨论题。':quiz3?'仅 Chapter 7 / Lesson 27：Worksheet 原题与课件延伸题。每次随机生成 10 或 20 道选择 / 判断题，加 1 道简答题。':'从所有 Worksheet 原题中随机抽取：20 或 40 道选择 / 判断题，加 1 道简答题。')+'</p><div class="exam-actions">'+sizes.map(n=>'<button type="button" data-exam="'+n+'" '+(mc.length<n||!short.length?'disabled':'')+'>生成 '+n+' 题模拟卷</button>').join('')+'</div><p class="help">题库共 '+mc.length+' 道选择 / 判断题、'+short.length+' 道简答题。简答题提供参考答案供自评；模拟卷不会改变 Worksheet 的练习进度。</p>'+(quiz4?'<p><a href="#/notes/28">冲突成因</a> · <a href="#/work/28">练习 28</a> · <a href="#/notes/29">解决策略</a> · <a href="#/work/29">练习 29</a></p>':quiz3?'<p><a href="#/notes/27">复习 Chapter 7 知识点</a> · <a href="#/work/27">练习原题 Worksheet</a> · <a href="#/exam">全课程模拟卷</a></p>':'<p><a href="#/quiz4">Quiz 4 · Managing Conflict</a> · <a href="#/quiz3">Quiz 3：仅 Chapter 7 专项练习 →</a></p>')+'</div><div id="exam-content"></div></div>';
 root.querySelectorAll('[data-exam]').forEach(b=>b.addEventListener('click',()=>{exam={scope,questions:[...shuffled(mc).slice(0,Number(b.dataset.exam)),...shuffled(short).slice(0,1)]};drawExam()}));
 if(exam)drawExam();
}
function drawExam(){
 const qs=exam.questions,box=root.querySelector('#exam-content');
 box.innerHTML='<form class="exam-form"><p class="help">共 '+(qs.length-1)+' 道选择 / 判断题 + 1 道简答题。选择题可勾选多个选项；本题库每题目前只有一个标准答案，多选须全部正确才得分。提交后查看答案和错题解析，未答按错计。</p><div class="exam-result" aria-live="polite"></div>'+qs.map((q,i)=>'<section class="q exam-question" data-id="'+esc(q.id)+'"><div class="num">'+(q.options.length?'QUESTION '+fmt(i+1):'SHORT ANSWER')+' · '+esc(sourceLabel(q.id))+' · Q'+esc(q.id.split('-')[1])+'</div><div class="prompt">'+esc(q.prompt)+'</div>'+(q.options.length?choiceButtons(q,'',q.options.length>2):'<textarea aria-label="Short answer" maxlength="12000" placeholder="Write your answer in English…"></textarea>')+'<div class="response"></div></section>').join('')+'<button type="submit">提交并查看答案</button></form>';
 updateExamSidebar();
}
function wrongExplanation(q,selected,r){
 const key=KEYS[q.id],correctIndex=Number(key.correct),correctOption=q.options[correctIndex],lesson=data.lessons.find(l=>l.id===q.lesson);
 const picked=selected.length?selected.map(v=>String.fromCharCode(65+Number(v))+'. '+q.options[Number(v)]).join('；'):'未作答';
 const ref=explanations[q.id]||'本题暂无中文说明，请结合本课知识点复习。';
 const sections=lesson?.sections||[];
 return '<div class="feedback wrong exam-explanation"><b>错题解析</b><p><strong>你的选择：</strong>'+esc(picked)+'</p><p><strong>正确答案：</strong>'+String.fromCharCode(65+correctIndex)+'. '+esc(correctOption)+'</p><p><strong>参考说明：</strong>'+esc(ref)+'</p><small>答案来源：'+esc(sourceLabel(q.id))+'</small>'+(sections.length?'<details><summary>展开本课知识点辅助理解</summary>'+sections.map(x=>'<div class="explain-note"><strong>'+esc(x[2]||x[0])+'</strong><p>'+esc(x[3]||x[1])+'</p></div>').join('')+'</details>':'')+'<p><a href="#/notes/'+q.lesson+'">复习 Lesson '+q.lesson+' 知识点</a></p></div>'
}
async function checkExam(form){
 const btn=form.querySelector('button[type=submit]'),result=form.querySelector('.exam-result'),rows=[...form.querySelectorAll('.exam-question')];btn.disabled=true;result.textContent='正在核对答案…';
 try{let correct=0,answered=0,fail=0;for(const row of rows){const area=row.querySelector('.response'),q=data.questions.find(x=>x.id===row.dataset.id),isChoice=!!row.querySelector('.choices');try{if(!q)throw Error();if(isChoice){const selected=[...row.querySelectorAll('input:checked')].map(x=>x.value);if(selected.length)answered++;const r=checkAnswer(q.id,selected[0]||'0');if(!r)throw Error();const isCorrect=selected.length===1&&r.correct;row.dataset.grade=isCorrect?'correct':'wrong';if(isCorrect){correct++;area.innerHTML=feedback(r,q.id)}else area.innerHTML=wrongExplanation(q,selected,r)}else{const value=row.querySelector('textarea')?.value.trim()||'See reference answer';const r=checkAnswer(q.id,value);if(!r)throw Error();area.innerHTML=feedback(r,q.id)}}catch{delete row.dataset.grade;fail++;area.innerHTML='<div class="feedback wrong">答案暂时无法加载，请重新提交。</div>'}}
 result.innerHTML='<div class="feedback"><b>选择 / 判断题：'+correct+' / '+(rows.length-1)+' 正确</b><p>已作答 '+answered+' 题；简答题请对照参考答案自评。'+(fail?'有 '+fail+' 题核对失败，请重新提交。':'')+'</p></div>';updateExamSidebar();result.scrollIntoView({behavior:'smooth',block:'center'})}finally{btn.disabled=false}
}

function updateExamSidebar(){
 const panel=root.querySelector('#exam-sidebar');if(!panel)return;
 const rows=[...root.querySelectorAll('.exam-question')];
 if(!rows.length){panel.innerHTML='<p>生成模拟卷后，这里会显示作答进度和题目导航。</p>';return}
 const done=rows.filter(row=>row.querySelector('input:checked')||row.querySelector('textarea')?.value.trim()).length;
 panel.innerHTML='<p>已作答 <strong>'+done+' / '+rows.length+'</strong></p><div class="side-track"><i style="width:'+(100*done/rows.length)+'%"></i></div><div class="exam-jumps">'+rows.map((row,i)=>'<button type="button" class="jump '+(row.dataset.grade==='wrong'?'incorrect':row.querySelector('input:checked')||row.querySelector('textarea')?.value.trim()?'answered':'')+'" data-jump="'+i+'" aria-label="跳转到'+(i===rows.length-1?'简答题':'第 '+(i+1)+' 题'+(row.dataset.grade==='wrong'?'，错误或未作答':''))+'">'+(i===rows.length-1?'简':i+1)+'</button>').join('')+'</div>';
}
function addDetailLayout(kind,mode,lesson){
 const detail=root.querySelector('.detail');if(!detail)return;
 const layout=document.createElement('div');layout.className='detail-layout';detail.before(layout);layout.appendChild(detail);
 const side=document.createElement('aside');side.className='side-panel';
 if(kind==='exam'||kind==='quiz3'||kind==='quiz4')side.innerHTML='<div class="kicker">PRACTICE EXAM</div><h2>答题进度</h2><div id="exam-sidebar"></div>';
 else{const active=lesson?.id||(kind==='jobs'?18:null);side.innerHTML='<div class="kicker">LESSON DIRECTORY</div><h2>课程导航</h2><nav class="side-lessons" aria-label="课程导航">'+data.lessons.map(l=>'<a '+(l.id===active?'class="current" aria-current="page" ':'')+'href="#/'+mode+'/'+l.id+'"><span>'+fmt(l.id)+'</span>'+esc(l.zh)+'</a>').join('')+'</nav>'}
 layout.appendChild(side);if(kind==='exam'||kind==='quiz3'||kind==='quiz4')updateExamSidebar();
}
function updateProgress(qs){let p=document.querySelector('#progress');if(p)p.textContent='已核对 '+count(qs)+' / '+qs.length+' 题 · '+(persistent?'进度保存在此设备':'浏览器存储不可用，本次进度仅保留在当前页面')}
function render(){if(!data)return;const [,kind,n]=location.hash.slice(1).split('/'),mode=kind==='work'?'work':'notes',l=data.lessons.find(l=>l.id===Number(n));if(kind==='exam'||kind==='quiz3'||kind==='quiz4')examPage(kind==='exam'?'all':kind);else if(kind==='jobs')jobs();else if(l)detail(mode,l);else home(mode,!kind);if(kind==='exam'||kind==='quiz3'||kind==='quiz4'||kind==='jobs'||l)addDetailLayout(kind,kind==='jobs'?'work':mode,l);window.scrollTo(0,0)}
root.addEventListener('click',e=>{const b=e.target.closest('[data-jump]');if(b)root.querySelectorAll('.exam-question')[Number(b.dataset.jump)]?.scrollIntoView({behavior:'smooth',block:'start'})});
root.addEventListener('input',e=>{const f=e.target.closest('form');if(f?.classList.contains('exam-form')){const result=f.querySelector('.exam-result');if(result.innerHTML)result.innerHTML='<p class="help">答案已修改，请重新提交查看最新结果。</p>';const row=e.target.closest('.exam-question');if(row){delete row.dataset.grade;row.querySelector('.response').innerHTML=''}updateExamSidebar();return;}if(!f)return;state[f.dataset.id]={value:e.target.value};save();f.querySelector('.response').innerHTML='';refreshProgress()});
root.addEventListener('submit',async e=>{e.preventDefault();if(e.target.classList.contains('exam-form')){await checkExam(e.target);return}const f=e.target,id=f.dataset.id,input=f.querySelector('input[type=radio]:checked,textarea'),value=input?.value||'',area=f.querySelector('.response'),btn=f.querySelector('button');if(!value.trim()){area.textContent='Please enter an answer first.';return}btn.disabled=true;try{const result=await checkAnswer(id,value);if(!result)throw Error();if(state[id]?.value!==value&&input.value!==value)return;if(input.value!==value)return;state[id]={value,result};save();area.innerHTML=feedback(result,id);refreshProgress()}catch{area.textContent='Could not check your answer. Please try again.'}finally{btn.disabled=false}});
window.addEventListener('hashchange',render);
Promise.all([fetch('catalog.json?v=quiz3-1'),fetch('keys.json?v=quiz3-1'),fetch('explanations.json?v=quiz3-1')]).then(async rs=>{if(rs.some(r=>!r.ok))throw Error();const j=await Promise.all(rs.map(r=>r.json()));data=j[0];loadKeys(j[1]);explanations=j[2];data.lessons.push(...conflict.lessons);data.questions.push(...conflict.questions);Object.assign(KEYS,conflict.keys);Object.assign(explanations,conflict.explanations);render()}).catch(()=>root.textContent='课程暂时无法加载，请刷新后重试。');
