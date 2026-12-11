import 'dotenv/config';
import {Client, GatewayIntentBits, Partials } from 'discord.js';
import fs from 'node:fs';
import {randomUUID, randomInt} from 'node:crypto';
const client=new Client({intents:[GatewayIntentBits.Guilds,GatewayIntentBits.GuildMessages,GatewayIntentBits.DirectMessages,GatewayIntentBits.MessageContent],partials:[Partials.Channel]});
const dir=process.env.DATA_DIR||'./data'; fs.mkdirSync(dir,{recursive:true}); const file=dir+'/assistant-games.json';
const games=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{};
const save=()=>{if(fs.existsSync(file)){fs.copyFileSync(file,file+'.bak.tmp');fs.renameSync(file+'.bak.tmp',file+'.bak');}fs.writeFileSync(file+'.tmp',JSON.stringify(games,null,2));fs.renameSync(file+'.tmp',file)};
const send=async(ch,content)=>{for(let i=0;i<content.length;i+=1900)await ch.send({content:content.slice(i,i+1900),allowedMentions:{parse:[]}})};
const dm=async(id,text)=>send(await client.users.fetch(id),text);
async function report(g){
  await dm(g.gm,`**GM dossier — session ${g.id}**\n**Brink for Them:** ${g.them||'Pending'}\nCard stacks are listed top to bottom.`);
  for(const id of g.players) await dm(g.gm,`Player: <@${id}>\n${sheet(g,id)}`);
}
async function deliverReady(g){
  const failed=[];
  for(const id of g.players) try{await dm(id,sheet(g,id))}catch{failed.push(id)}
  try{await report(g)}catch{failed.push(g.gm)}
  g.deliveryPending=failed;save();
  await post(g,failed.length?'Character creation complete, but private delivery failed. Enable DMs and have the GM use `.resume` before `.begin`.':'Character creation complete. GM dossier delivered privately. Type `.begin` when ready.');
}

const post=async(g,text)=>send(await client.channels.fetch(g.channel),text);
const candles=g=>`${'🕯️ '.repeat(g.candles)}\n**${g.candles}/${g.initialCandles??10} candles remain.**`;
const orderOf=p=>p.order||['virtue','vice','hope','brink'];
const sheet=(g,id)=>{const p=g.cards[id];return `**${p.name||'Unnamed'}**\n${p.description||''}\n${orderOf(p).map(k=>`${p.burned.includes(k)?'~~':''}${k}: ${p[k]||'Pending'}${p.burned.includes(k)?'~~':''}`).join('\n')}\nActive: ${orderOf(p).find(k=>!p.burned.includes(k))||'None'}`};
const members=g=>[g.gm,...g.players];
const alive=g=>members(g).filter(x=>!(g.dead||[]).includes(x));
const nextTruth=g=>{const a=alive(g),t=g.truthPhase;if(!t||!t.left)return null;return a.includes(t.next)?t.next:a[0]};
const clockwise=(g,id)=>{const a=members(g),i=a.indexOf(id);for(let k=1;k<=a.length;k++){const x=a[(i+k)%a.length];if(alive(g).includes(x))return x;}return g.gm};
const truthPrompt=async g=>{const t=g.truthPhase;if(t.left>0){const id=nextTruth(g);return (await client.channels.fetch(g.channel)).send({content:`${t.left} individual truths remaining. <@${id}>, use .truth your statement.`,allowedMentions:{users:[id]}})}return post(g,'All living players: **And we are alive.** GM: use `.truths done` after the collective declaration.');};
const checkpoint=g=>{const copy=structuredClone(g);delete copy.undo;g.undo=copy;};

// Standalone trackers share persistence but never enter character creation.
async function trackerCommand(g,cmd,args,id,reply){
 const owner=id===g.gm, t=g.truthPhase;
 if(['candles','candle','status'].includes(cmd))return reply(candles(g));
 if(['truthlog','currenttruths'].includes(cmd)||(cmd==='truth'&&!args.length))return reply(truthPage(g,args));
 if(cmd==='summary')return reply(candles(g)+'\n'+truthPage(g,[]));
 if(cmd==='truth'){
  if(!t?.started||!t.left)return reply('No individual truth pending.');
  const value=args.join(' ').trim();if(!value||value.length>1000)return reply('Enter one truth, up to 1000 characters.');
  checkpoint(g);(g.truthLog??=[]).push({author:id,candles:g.candles,text:value});t.left--;save();
  return reply(`Truth established: ${value}\n${trackerPrompt(g)}`);
 }
 if(!owner)return reply('Only the tracker owner can manage this tracker.');
 if(cmd==='edittruth')return reply(editTruth(g,args));
 if(cmd==='backup')return reply(await backup(g,id));
 if(cmd==='undo'){if(!g.undo)return reply('No action to undo.');games[g.channel]=g.undo;save();return reply('Last action reversed. '+candles(games[g.channel]));}
 if(cmd==='endtracker'){delete games[g.channel];save();return reply('Tracker closed.');}
 if(cmd==='resettracker'){checkpoint(g);g.candles=g.initialCandles;g.truthLog=[];g.truthPhase=null;save();return reply('Tracker reset. '+candles(g));}
 if(['ext','extinguish'].includes(cmd)){
  if(!g.candles)return reply('All candles are already extinguished.');
  checkpoint(g);g.candles--;
  if(!g.candles)g.truthPhase=null;
  else if(t)t.left=Math.max(0,t.left-1);
  else g.truthPhase={left:g.candles-1,started:false};
  save();return reply(candles(g)+(g.candles?(g.truthPhase.started?'\n'+trackerPrompt(g):'\nUse `.truths` to begin Establishing Truths.'):'\n**The game has ended.**'));
 }
 if(cmd==='truths'){
  if(!t)return reply('No pending Truths phase.');
  if(args[0]==='done'){if(!t.started||t.left)return reply('Finish individual truths first.');checkpoint(g);g.truthPhase=null;save();return reply(g.candles===1?'**The Last Stand begins.**':'The next scene begins.');}
  if(!t.started){checkpoint(g);t.started=true;save();return reply('**These things are true. The world is dark.**\n'+trackerPrompt(g));}
  return reply(trackerPrompt(g));
 }
 return reply('Tracker mode: .candles | .ext | .truths | .truth text | .truthlog | .truths done | .undo | .resettracker | .endtracker');
}
const trackerPrompt=g=>g.truthPhase.left?`${g.truthPhase.left} individual truths remaining. Use .truth your statement; the GM manages turn order.`:'All living players: **And we are alive.** Tracker owner: use `.truths done` after the collective declaration.';

const prompts={order:'Please arrange your Hope, Virtue and Vice in your preferred order. The first card is active; burning it reveals the next. Brink is automatically last. Simply reply: Hope, Virtue, Vice (or use .order).',virtue:'Write a single positive trait that generally helps solve problems using `.virtue word`.',vice:'Write a single negative trait that generally creates complications using `.vice word`.',hope:'Write your own Moment using `.hope when ...`.',brink:'Write a secret Brink using `.brink description`.',name:'Enter your character name using `.name name`.',description:'Enter appearance and concept using `.description text`.'};
async function prompt(g){const ids=g.stage==='brink'?members(g):g.players;for(const id of ids){let msg=prompts[g.stage];if(g.stage==='order')msg=sheet(g,id)+'\n'+msg;if(g.stage==='brink'){const target=members(g)[(members(g).indexOf(id)-1+members(g).length)%members(g).length];msg+=target===g.gm?' I have seen Them... Describe a strength, capability or identity, not a weakness.':` Your target is ${g.cards[target].name || "Unnamed"} (<@${target}>). ${id===g.gm?'They have seen you...':'I have seen you...'}`;}try{await dm(id,`Session ${g.id}: ${msg}\nYou may also reply with just your answer (select the session first if you have multiple games).\nIf needed, use \`.${g.stage} ${g.id} your answer\`.`)}catch{await post(g,`<@${id}>: DMs unavailable. Enable DMs and use .resume here.`)}}}
async function advance(g){const ids=g.stage==='brink'?members(g):g.players;if(!ids.every(id=>g.answers[id]))return;const stage=g.stage;for(const id of ids){let target=id;if(stage==='virtue'||stage==='vice'){const i=ids.indexOf(id);target=ids[(i+(stage==='virtue'?1:ids.length-1))%ids.length]}if(stage==='brink')target=ids[(ids.indexOf(id)-1+ids.length)%ids.length];if(target===g.gm)g.them=g.answers[id];else g.cards[target][stage]=g.answers[id];}g.answers={};g.stage=({virtue:'vice',vice:'module',hope:'brink',brink:'order',name:'description',description:'hope',order:'ready'})[stage];save();if(stage==='brink'){try{await dm(g.gm,`**Brink for Them:** ${g.them}`)}catch{await post(g,'GM: enable DMs to receive the Brink for Them.')}await prompt(g);}else if(stage==='vice'){for(const id of g.players)try{await dm(id,`**Your Traits are:**\n**Virtue:** ${g.cards[id].virtue}\n**Vice:** ${g.cards[id].vice}\nKeep these in mind as you develop your character.`)}catch{await post(g,`<@${id}> could not receive traits. Enable DMs; GM can use .resume.`)} await post(g,'Traits assigned. GM: introduce your module, then type `.setup` to continue.');}else if(g.stage==='ready'){g.deliveryPending=members(g);save();await deliverReady(g);}else await prompt(g);}
async function consent(g,id,yes){if(g.stage!=='consent'||!g.invited.includes(id)||g.responses[id]!==undefined)return 'This invitation is no longer pending.';g.responses[id]=yes;save();if(g.invited.every(x=>g.responses[x]!==undefined))await post(g,'All invitations answered. GM: use `.setup` to start character creation.');return yes?'Participation accepted.':'Participation declined.';}
// Each channel has its own FIFO. All writes remain synchronous and atomic.
const queues=new Map(), selectionFile=dir+'/session-selection.json';
const selected=new Map(Object.entries(fs.existsSync(selectionFile)?JSON.parse(fs.readFileSync(selectionFile,'utf8')):{}));
const aliases={c:'candles',s:'sheet',t:'truth',tl:'truthlog',st:'status',b:'burn',r:'roll',a:'alive',h:'help',gmr:'gmreport'};
function truthPage(g,args){const log=g.truthLog||[];if(!log.length)return 'No truths established yet.';if(!args.length)return log.map((v,i)=>`${i+1}. [${v.candles} candles] ${v.text}`).join('\n');const page=Number(args[0]),size=5,total=Math.ceil(log.length/size);if(!Number.isInteger(page)||page<1||page>total)return `Choose a page from 1 to ${total}.`;return `Truths — page ${page}/${total}\n`+log.slice((page-1)*size,page*size).map((v,i)=>`${(page-1)*size+i+1}. [${v.candles} candles] ${v.text}`).join('\n');}
function editTruth(g,args){const n=Number(args[0]),value=args.slice(1).join(' ').trim();if(!Number.isInteger(n)||n<1||n>(g.truthLog||[]).length||!value||value.length>1000)return 'Use .edittruth number replacement text (up to 1000 characters).';checkpoint(g);g.truthLog[n-1].text=value;save();return `Truth ${n} corrected.`;}
async function backup(g,id){await (await client.users.fetch(id)).send({files:[{attachment:Buffer.from(JSON.stringify(g,null,2)),name:`session-${g.id}.json`}]});return 'Backup sent privately.';}

const serial=(key,fn)=>{const task=(queues.get(key)||Promise.resolve()).then(fn);const tail=task.catch(e=>console.error(e));queues.set(key,tail);tail.then(()=>{if(queues.get(key)===tail)queues.delete(key)});return task;};
const candidatesFor=id=>Object.values(games).filter(g=>g.mode!=='tracker'&&(members(g).includes(id)||(g.stage==='consent'&&g.invited.includes(id)&&g.responses[id]!==false)));
const sessionList=gs=>gs.map(g=>`<#${g.channel}> — ${g.stage} — ${g.id}`).join('\n')||'No active games.';
client.on('interactionCreate',async i=>{if(!i.isButton()||!i.customId.startsWith('tc:'))return;try{await i.deferReply({flags:i.inGuild()?64:undefined});const [,sid,choice]=i.customId.split(':');const found=Object.values(games).find(x=>x.id===sid);if(!found)return i.editReply('Session no longer exists.');await serial(found.channel,async()=>{const g=games[found.channel];await i.editReply(g?.id===sid?await consent(g,i.user.id,choice==='yes'):'Session no longer exists.');});}catch(e){console.error(e);}});
client.on('messageCreate',async m=>{if(m.author.bot)return;const id=m.author.id,reply=t=>send(m.channel,t);let content=m.content;const candidates=m.guild?[]:candidatesFor(id);let chosen=null;
if(!content.startsWith('.')){if(m.guild)return;const pending=candidates.filter(x=>prompts[x.stage]&&(x.players.includes(id)||(x.stage==='brink'&&x.gm===id))&&!x.answers[id]);chosen=pending.find(x=>x.id===selected.get(id))||(candidates.length===1&&pending.length===1?pending[0]:null);if(!chosen){if(pending.length)await reply('Choose a game with .switch session-ID first.\n'+sessionList(pending));return;}content='.'+chosen.stage+' '+content;}
const [raw,...args]=content.slice(1).trim().split(/\s+/);const cmd=aliases[raw.toLowerCase()]||raw.toLowerCase();
if(!m.guild){if(cmd==='games')return reply(sessionList(candidates));if(cmd==='switch'){const target=candidates.find(x=>x.id===args[0]||x.channel===args[0]?.replace(/[<#>]/g,''));if(!target)return reply('Use .switch session-ID from .games.');selected.set(id,target.id);fs.writeFileSync(selectionFile+'.tmp',JSON.stringify(Object.fromEntries(selected)));fs.renameSync(selectionFile+'.tmp',selectionFile);return reply('Selected <#'+target.channel+'>.');}const explicit=candidates.find(x=>x.id===args[0]);if(explicit){chosen=explicit;args.shift();}if(!chosen)chosen=candidates.find(x=>x.id===selected.get(id))||(candidates.length===1?candidates[0]:null);if(!chosen&&cmd!=='help')return reply('Choose a game with .switch session-ID, or include its ID after the command.\n'+sessionList(candidates));}
const key=m.guild?m.channelId:chosen?.channel||m.channelId;
return serial(key,async()=>{let g=games[key];try{if(chosen&&g?.id!==chosen.id)return reply('Session no longer exists.');
if(cmd==='help')return reply('Shortcuts: .c .s .t .tl .st .b .r .a .h .gmr\nTruths: .truthlog [page] | .summary | GM: .edittruth number text | .backup | .progress (full game)\nDM session selection: .games | .switch session-ID\nTracker: .tracker [1–10] | .resettracker | .endtracker\nGM: .startgame @players | .setup | .begin | .gmreport | .ext / .extinguish | .end\nEveryone: .candles / .candle | .status | .resume\nPlayers: .sheet (DM) | .order (during setup) | .burn | .accept / .decline | .truth text | .truthlog | .die | .alive | .roll\nGM: .truths | .truths done | .ext @player | .undo | .edit @player field value | .remove @player | .whisper @player text | .backup | .pause | .skip');
if(cmd==='tracker'){
 if(!m.guild)return reply('Initialize a tracker in a server channel.');
 if(g)return reply('A game or tracker already exists here.');
 const n=args.length?Number(args[0]):10;if(args.length>1||!Number.isInteger(n)||n<1||n>10)return reply('Use .tracker or .tracker 1–10.');
 g=games[m.channelId]={id:randomUUID(),channel:m.channelId,gm:id,mode:'tracker',stage:'tracker',players:[],invited:[],candles:n,initialCandles:n,truthLog:[],truthPhase:null};save();return reply('**Standalone Tracker Initialized**\n'+candles(g));
}
if(g?.mode==='tracker')return trackerCommand(g,cmd,args,id,reply);
if(cmd==='startgame'){if(!m.guild)return reply('Start in a server channel.');if(g)return reply('A session already exists here.');const invited=[...m.mentions.users.values()].filter(u=>!u.bot&&u.id!==id).map(u=>u.id);if(invited.length<2)return reply('Mention at least two players. You are the GM.');g=games[m.channelId]={id:randomUUID(),channel:m.channelId,gm:id,invited,responses:{},players:[],cards:{},answers:{},stage:'consent',candles:10};save();await m.channel.send({content:`Ten Candles invitation: ${invited.map(x=>`<@${x}>`).join(' ')}. Reply with .accept or .decline in this channel.`,allowedMentions:{users:invited}});return;}
if(!g)return reply('No active session here.');const gm=id===g.gm,player=g.players.includes(id);if(!gm&&!player&&!(g.stage==='consent'&&g.invited.includes(id)))return reply('You are not part of this session.');
if(cmd==='accept'||cmd==='decline')return reply(await consent(g,id,cmd==='accept'));
if(cmd==='setup'&&gm){if(g.stage==='consent'){if(!g.invited.every(x=>g.responses[x]!==undefined))return reply('Waiting for all invited players to answer.');g.players=g.invited.filter(x=>g.responses[x]);if(g.players.length<2)return reply('At least two accepted players are needed to exchange traits. Use .end and start again.');for(let i=g.players.length-1;i>0;i--){const j=randomInt(i+1);[g.players[i],g.players[j]]=[g.players[j],g.players[i]];}for(const p of g.players)g.cards[p]={burned:[]};g.stage='virtue';}else if(g.stage==='module')g.stage='name';else return reply('Setup already underway.');save();await reply('Character creation prompts sent privately.');return prompt(g);}
if(cmd==='gmreport'){if(!gm)return reply('GM only.');if(!['ready','playing','finished'].includes(g.stage))return reply('Finish character creation first.');await report(g);return reply('GM dossier sent privately.');}
if(cmd==='resume'){if(!gm)return reply('Ask the GM to resend setup prompts.');if(g.stage==='ready'&&gm)return deliverReady(g);if(g.stage==='module'){for(const pid of g.players)await dm(pid,`**Your Traits are:**\n**Virtue:** ${g.cards[pid].virtue}\n**Vice:** ${g.cards[pid].vice}`);return reply('Traits resent.');}if(gm&&g.them)await dm(id,`**Brink for Them:** ${g.them}`);if(!prompts[g.stage])return reply(`Current stage: ${g.stage}`);return prompt(g);}
if(cmd==='status')return reply(`Session ${g.id} | ${g.stage} | ${g.players.length} players | ${g.candles} candles`);
if(cmd==='sheet'){if(!player)return reply('Only players have sheets.');return dm(id,sheet(g,id));}
if(cmd===g.stage&&prompts[cmd]){if(m.guild)return reply('Submit character details in DMs.');if(!player&&!(gm&&cmd==='brink'))return reply('Not your turn.');const value=args.join(' ').trim();if(!value||value.length>300||(['virtue','vice'].includes(cmd)&&/\s/.test(value)))return reply('Enter a valid answer (traits: one word; other fields: up to 300 characters).');if(cmd==='order'){const order=value.toLowerCase().split(/[\s,]+/);if(order.length===3)order.push('brink');if(order.length!==4||new Set(order).size!==4||order[3]!=='brink'||!['virtue','vice','hope'].every(k=>order.includes(k)))return reply('Choose Hope, Virtue and Vice once each. Brink is automatically last.');g.answers[id]=order;}else g.answers[id]=value;save();await reply('Saved.');return await advance(g);}
if(cmd==='begin'&&gm){if(g.stage!=='ready')return reply('Finish character creation first.');if(g.deliveryPending?.length)return reply('Private delivery pending. Use .resume first.');g.stage='playing';save();return post(g,`The game begins.\n${candles(g)}`);}
if(['candles','candle'].includes(cmd))return reply(candles(g));
if(cmd==='truthlog'||cmd==='currenttruths'||(cmd==='truth'&&!args.length))return reply(truthPage(g,args));
if(cmd==='edittruth'&&gm)return reply(editTruth(g,args));
if(cmd==='summary')return reply(candles(g)+'\n'+truthPage(g,[]));
if(cmd==='progress'&&gm){const ids=g.stage==='consent'?g.invited:g.stage==='brink'?members(g):g.players;return reply(`Stage: ${g.stage}\n`+ids.map(x=>`<@${x}>: ${g.stage==='consent'?(g.responses[x]===undefined?'Pending':g.responses[x]?'Accepted':'Declined'):g.answers[x]?'Submitted':'Pending'}`).join('\n'));}
if(cmd==='alive')return reply(alive(g).filter(x=>x!==g.gm).map(x=>`<@${x}> — ${g.cards[x]?.name||'Unnamed'}`).join('\n')||'No living characters.');
if(cmd==='backup'&&gm){const data=Buffer.from(JSON.stringify(g,null,2));await (await client.users.fetch(id)).send({files:[{attachment:data,name:`session-${g.id}.json`}]});return reply('Backup sent privately.');}
if(cmd==='undo'&&gm){if(!g.undo)return reply('No action to undo.');games[g.channel]=g.undo;save();return post(g,'Last gameplay action reversed. '+candles(games[g.channel]));}
if(cmd==='pause'&&gm){g.paused=!g.paused;save();return reply(g.paused?'Gameplay paused.':'Gameplay resumed.');}
if(cmd==='whisper'&&gm){const target=m.mentions.users.first();if(!target||!g.players.includes(target.id))return reply('Mention a player.');await dm(target.id,args.slice(1).join(' '));return reply('Private message sent.');}
if(cmd==='edit'&&gm){if(m.guild)return reply('Use .edit in DMs to keep character details private.');const target=m.mentions.users.first(),field=args[1]?.toLowerCase(),value=args.slice(2).join(' ');if(!target||!g.cards[target.id]||!['name','description','virtue','vice','hope','brink'].includes(field)||!value||value.length>300||!['ready','playing','finished'].includes(g.stage))return reply('Use .edit @player field value after setup.');checkpoint(g);g.cards[target.id][field]=value;save();await dm(target.id,sheet(g,target.id));return reply('Character updated.');}
if(cmd==='remove'&&gm&&g.stage==='consent'){const target=m.mentions.users.first()?.id;if(!g.invited.includes(target))return reply('Mention an invited player.');g.invited=g.invited.filter(x=>x!==target);delete g.responses[target];save();return reply('Invitation removed.');}
if(g.paused&&['ext','extinguish','truth','truths','burn','die','roll','skip','remove'].includes(cmd))return reply('Gameplay paused.');
if((cmd==='die'&&player||cmd==='remove'&&gm)&&g.stage==='playing'){const target=cmd==='die'?id:m.mentions.users.first()?.id;if(!g.players.includes(target)||!alive(g).includes(target))return reply('Not a living player.');checkpoint(g);g.dead=[...(g.dead||[]),target];if(g.truthPhase?.next===target)g.truthPhase.next=clockwise(g,target);save();await post(g,`<@${target}> is no longer alive.`);if(g.truthPhase?.started)return truthPrompt(g);return;}
if(['ext','extinguish'].includes(cmd)&&gm){if(g.stage!=='playing')return reply('The game is not running.');const target=m.mentions.users.first()?.id;if(target&&!alive(g).includes(target))return reply('Choose a living participant.');checkpoint(g);g.candles=Math.max(0,g.candles-1);if(!g.candles){g.stage='finished';g.truthPhase=null;}else if(g.truthPhase){g.truthPhase.left=Math.max(0,g.truthPhase.left-1);}else{g.truthPhase={left:g.candles-1,next:target||g.gm,started:false};}save();await post(g,candles(g)+(g.candles?'\nGM: use `.truths` to begin or continue.':'\n**The game has ended.**'));if(g.truthPhase?.started)return truthPrompt(g);return;}
if(cmd==='truths'&&gm){if(!g.truthPhase||g.stage!=='playing')return reply('No pending Truths phase.');const t=g.truthPhase;if(args[0]==='done'){if(!t.started||t.left)return reply('Finish individual truths first.');checkpoint(g);g.truthPhase=null;g.dice=g.candles;save();return post(g,g.candles===1?'**The Last Stand begins.**':'The next scene begins.');}if(!t.started){checkpoint(g);t.started=true;save();await post(g,'**These things are true. The world is dark.**');}return truthPrompt(g);}
if(cmd==='truth'||cmd==='skip'&&gm){const t=g.truthPhase;if(!t?.started||!t.left||g.stage!=='playing')return reply('No individual truth pending.');const who=nextTruth(g);if(cmd==='truth'&&(id!==who||!m.guild))return reply('Only the assigned participant may submit in the game channel.');const value=args.join(' ').trim();if(cmd==='truth'&&(!value||value.length>1000))return reply('Enter one truth, up to 1000 characters.');checkpoint(g);if(cmd==='truth'){(g.truthLog??=[]).push({author:id,candles:g.candles,text:value});t.left--;}t.next=clockwise(g,who);save();if(cmd==='truth')await post(g,`Truth established: ${value}`);return truthPrompt(g);}
if(cmd==='roll'&&(player||gm)){if(g.stage!=='playing'||g.truthPhase||!alive(g).includes(id))return reply('No roll available now.');const count=gm?10-g.candles:(g.dice??g.candles);if(!count)return reply('No dice available.');checkpoint(g);const dice=Array.from({length:count},()=>randomInt(1,7));if(!gm)g.dice=count-dice.filter(x=>x===1).length;save();return post(g,`${gm?'GM':'Player'} roll: ${dice.join(', ')} | Sixes: ${dice.filter(x=>x===6).length}${gm?'':` | Communal dice remaining: ${g.dice}. GM resolves conflict and narration manually.`}`);}
if(cmd==='burn'&&player){if(g.stage!=='playing'||g.truthPhase||!alive(g).includes(id))return reply('Burn unavailable now.');const p=g.cards[id],top=orderOf(p).find(k=>!p.burned.includes(k));if(!top)return reply('Nothing left to burn.');checkpoint(g);p.burned.push(top);save();await post(g,`<@${id}> burned their ${top}.`);return dm(id,sheet(g,id));}
if(cmd==='end'&&gm){delete games[g.channel];save();return reply('Session cleared.');}return reply('Command unavailable at this stage or for your role.');
}catch(e){console.error(e);try{await reply('Something went wrong. Check hosting logs.')}catch{}}});});
client.once('ready',()=>console.log(`CandleBot ready: ${client.user.tag}`));if(!process.env.DISCORD_TOKEN)throw Error('DISCORD_TOKEN missing');client.login(process.env.DISCORD_TOKEN);
