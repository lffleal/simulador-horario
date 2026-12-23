// Ligação ao Firebase: contas com e-mail e palavra-passe, e a base de dados partilhada.
import{initializeApp}from'firebase/app';
import{getAuth,onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,signOut,sendPasswordResetEmail,sendEmailVerification,setPersistence,browserLocalPersistence,browserSessionPersistence,connectAuthEmulator}from'firebase/auth';
import{getFirestore,collection,doc,onSnapshot,setDoc,deleteDoc,getDocsFromServer,getDocFromServer,addDoc,updateDoc,serverTimestamp,runTransaction,connectFirestoreEmulator}from'firebase/firestore';
const cfg=window.FIREBASE||{},ready=!!(cfg.apiKey&&cfg.projectId);
let auth,fs;
if(ready){const app=initializeApp(cfg);auth=getAuth(app);auth.languageCode='pt';fs=getFirestore(app);
  if(window.__EMU){connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});connectFirestoreEmulator(fs,'127.0.0.1',8080)}}
window.__nuvem={ready,
  onUser:f=>onAuthStateChanged(auth,f),
  signIn:async(e,p,keep)=>{await setPersistence(auth,keep?browserLocalPersistence:browserSessionPersistence);return signInWithEmailAndPassword(auth,e,p)},
  signUp:async(e,p,keep)=>{await setPersistence(auth,keep?browserLocalPersistence:browserSessionPersistence);const r=await createUserWithEmailAndPassword(auth,e,p);await sendEmailVerification(r.user);return r},
  resend:()=>sendEmailVerification(auth.currentUser),reset:e=>sendPasswordResetEmail(auth,e),out:()=>signOut(auth),
  check:async()=>{const u=auth.currentUser;await u.reload();if(u.emailVerified)await u.getIdToken(true);return u.emailVerified},
  user:()=>auth.currentUser,
  acesso:{list:async()=>(await getDocsFromServer(collection(fs,'acesso'))).docs.map(d=>({...d.data(),e:d.id})),meu:async()=>{try{const d=await Promise.race([getDocFromServer(doc(fs,'acesso',auth.currentUser.email)),new Promise((_,x)=>setTimeout(()=>x(new Error('tempo')),8e3))]);return d.exists()?d.data():null}catch(e){return e?.code==='permission-denied'?null:undefined}},add:(e,x)=>setDoc(doc(fs,'acesso',e),{desde:Date.now(),...x}),del:e=>deleteDoc(doc(fs,'acesso',e))},
  pedido:{meu:async()=>(await getDocFromServer(doc(fs,'pedidos',auth.currentUser.email))).exists(),faz:nome=>setDoc(doc(fs,'pedidos',auth.currentUser.email),{nome,em:serverTimestamp()}),recusa:e=>updateDoc(doc(fs,'pedidos',e),{recusado:true}),del:e=>deleteDoc(doc(fs,'pedidos',e)),
    espera:f=>onSnapshot(doc(fs,'acesso',auth.currentUser.email),d=>d.exists()&&f(),()=>{})},
  eq:{ouvir:(c,f,err)=>onSnapshot(collection(fs,c),q=>f(q.docs.map(d=>{const x=d.data({serverTimestamps:'estimate'});return{...x,id:d.id,emR:x.emR?.toMillis?.()??0,em:x.em?.toMillis?.()??x.em}})),err),
    propor:t=>addDoc(collection(fs,'trocas'),{...t,estado:'pedida',em:serverTimestamp()}),regista:t=>addDoc(collection(fs,'trocas'),{...t,estado:'aceite',em:serverTimestamp(),emR:serverTimestamp()}),muda:(id,estado,val)=>updateDoc(doc(fs,'trocas',id),{estado,emR:serverTimestamp(),...(val?{val}:{})})},
  db:{tx:(p,f)=>runTransaction(fs,async t=>{const r=doc(fs,p),s=await t.get(r),c=s.exists()?s.data().j:undefined,j=f(c);if(j!==c)t.set(r,{j,em:Date.now()});return j}),doc:p=>({set:v=>setDoc(doc(fs,p),v)}),collection:p=>({onSnapshot:(f,err)=>onSnapshot(collection(fs,p),{includeMetadataChanges:true},q=>f({metadata:q.metadata,docs:q.docs}),err)})}};
