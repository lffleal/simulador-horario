// Ligação ao Firebase: contas com e-mail e palavra-passe, e a base de dados partilhada.
import{initializeApp}from'firebase/app';
import{getAuth,onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,signOut,sendPasswordResetEmail,sendEmailVerification,setPersistence,browserLocalPersistence,browserSessionPersistence,connectAuthEmulator}from'firebase/auth';
import{getFirestore,collection,doc,onSnapshot,setDoc,deleteDoc,getDocsFromServer,runTransaction,connectFirestoreEmulator}from'firebase/firestore';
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
  acesso:{list:async()=>(await getDocsFromServer(collection(fs,'acesso'))).docs.map(d=>d.id),add:e=>setDoc(doc(fs,'acesso',e),{desde:Date.now()}),del:e=>deleteDoc(doc(fs,'acesso',e))},
  db:{tx:(p,f)=>runTransaction(fs,async t=>{const r=doc(fs,p),s=await t.get(r),c=s.exists()?s.data().j:undefined,j=f(c);if(j!==c)t.set(r,{j,em:Date.now()});return j}),doc:p=>({set:v=>setDoc(doc(fs,p),v)}),collection:p=>({onSnapshot:(f,err)=>onSnapshot(collection(fs,p),{includeMetadataChanges:true},q=>f({metadata:q.metadata,docs:q.docs}),err)})}};
