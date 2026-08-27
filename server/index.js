import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB = path.join(__dirname, 'data.json');
const PORT = process.env.PORT || 5000;
const SECRET = process.env.JWT_SECRET || 'change-this-secret-in-production';

const seed = {
  users: [],
  categories: [
    {id:'cat_food', name:'Food', type:'expense'}, {id:'cat_transport', name:'Transport', type:'expense'},
    {id:'cat_shopping', name:'Shopping', type:'expense'}, {id:'cat_education', name:'Education', type:'expense'},
    {id:'cat_entertainment', name:'Entertainment', type:'expense'}, {id:'cat_salary', name:'Salary', type:'income'},
    {id:'cat_freelance', name:'Freelance', type:'income'}
  ],
  transactions: [], budgets: []
};
if (!fs.existsSync(DB)) fs.writeFileSync(DB, JSON.stringify(seed, null, 2));
const readDB=()=>JSON.parse(fs.readFileSync(DB,'utf8'));
const writeDB=(db)=>fs.writeFileSync(DB, JSON.stringify(db,null,2));
const id=()=>crypto.randomUUID();
const hash=(password,salt=crypto.randomBytes(16).toString('hex'))=>({salt, hash:crypto.scryptSync(password,salt,64).toString('hex')});
const validPassword=(password,user)=>crypto.timingSafeEqual(Buffer.from(hash(password,user.salt).hash,'hex'),Buffer.from(user.passwordHash,'hex'));
const auth=(req,res,next)=>{try{const token=(req.headers.authorization||'').replace('Bearer ',''); if(!token) return res.status(401).json({message:'Authentication required'}); req.user=jwt.verify(token,SECRET); next();}catch{return res.status(401).json({message:'Invalid or expired token'});}};

const app=express(); app.use(cors()); app.use(express.json());
app.get('/api/health',(req,res)=>res.json({ok:true}));
app.post('/api/auth/register',(req,res)=>{
  const {name,email,password}=req.body||{}; if(!name||!email||!password) return res.status(400).json({message:'Name, email and password are required'});
  const db=readDB(); const normalized=email.trim().toLowerCase(); if(db.users.some(u=>u.email===normalized)) return res.status(409).json({message:'Email already registered'});
  const {salt,hash:passwordHash}=hash(password); const user={id:id(),name:name.trim(),email:normalized,salt,passwordHash,createdAt:new Date().toISOString()}; db.users.push(user); writeDB(db);
  const token=jwt.sign({id:user.id,email:user.email,name:user.name},SECRET,{expiresIn:'7d'}); res.status(201).json({token,user:{id:user.id,name:user.name,email:user.email}});
});
app.post('/api/auth/login',(req,res)=>{const {email,password}=req.body||{}; const db=readDB(); const user=db.users.find(u=>u.email===String(email||'').trim().toLowerCase()); if(!user||!validPassword(password||'',user)) return res.status(401).json({message:'Invalid email or password'}); const token=jwt.sign({id:user.id,email:user.email,name:user.name},SECRET,{expiresIn:'7d'}); res.json({token,user:{id:user.id,name:user.name,email:user.email}});});

app.get('/api/transactions',auth,(req,res)=>{const db=readDB(); res.json(db.transactions.filter(t=>t.userId===req.user.id).sort((a,b)=>b.date.localeCompare(a.date)));});
app.post('/api/transactions',auth,(req,res)=>{const {type,amount,category,description='',date}=req.body||{}; if(!['income','expense'].includes(type)||!Number.isFinite(Number(amount))||Number(amount)<=0||!category||!date) return res.status(400).json({message:'Valid type, amount, category and date are required'}); const db=readDB(); const t={id:id(),userId:req.user.id,type,amount:Number(amount),category,description,date}; db.transactions.push(t); writeDB(db); res.status(201).json(t);});
app.put('/api/transactions/:id',auth,(req,res)=>{const db=readDB(); const t=db.transactions.find(x=>x.id===req.params.id&&x.userId===req.user.id); if(!t)return res.status(404).json({message:'Transaction not found'}); Object.assign(t,req.body,{amount:Number(req.body.amount??t.amount)}); writeDB(db); res.json(t);});
app.delete('/api/transactions/:id',auth,(req,res)=>{const db=readDB(); const before=db.transactions.length; db.transactions=db.transactions.filter(x=>!(x.id===req.params.id&&x.userId===req.user.id)); if(before===db.transactions.length)return res.status(404).json({message:'Transaction not found'}); writeDB(db); res.json({message:'Transaction deleted'});});

app.get('/api/categories',auth,(req,res)=>res.json(readDB().categories));
app.post('/api/categories',auth,(req,res)=>{const {name,type='expense'}=req.body||{}; if(!name)return res.status(400).json({message:'Category name is required'}); const db=readDB(); const c={id:id(),name:name.trim(),type}; db.categories.push(c); writeDB(db); res.status(201).json(c);});
app.get('/api/budgets',auth,(req,res)=>res.json(readDB().budgets.filter(b=>b.userId===req.user.id)));
app.post('/api/budgets',auth,(req,res)=>{const {category,amount,month}=req.body||{}; if(!category||!Number.isFinite(Number(amount))||Number(amount)<=0||!month)return res.status(400).json({message:'Category, amount and month are required'}); const db=readDB(); const b={id:id(),userId:req.user.id,category,amount:Number(amount),month}; db.budgets.push(b); writeDB(db); res.status(201).json(b);});
app.get('/api/reports',auth,(req,res)=>{const db=readDB(); const ts=db.transactions.filter(t=>t.userId===req.user.id); const income=ts.filter(t=>t.type==='income').reduce((s,t)=>s+t.amount,0); const expenses=ts.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0); const byCategory={}; ts.filter(t=>t.type==='expense').forEach(t=>byCategory[t.category]=(byCategory[t.category]||0)+t.amount); const monthly={}; ts.forEach(t=>{const m=t.date.slice(0,7); monthly[m]??={income:0,expense:0}; monthly[m][t.type]+=t.amount;}); res.json({income,expenses,balance:income-expenses,byCategory:Object.entries(byCategory).map(([category,total])=>({category,total})),monthly:Object.entries(monthly).sort().map(([month,v])=>({month,...v}))});});

const clientDist=path.join(__dirname,'../client/dist'); if(fs.existsSync(clientDist)){app.use(express.static(clientDist)); app.get('*',(req,res)=>res.sendFile(path.join(clientDist,'index.html')));}
app.listen(PORT,()=>console.log(`API running on http://localhost:${PORT}`));
