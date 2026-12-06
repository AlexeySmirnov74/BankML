// Russian RV/R1/R2 stemming, following the published Snowball algorithm.
// Word forms share a stem; this is not a dictionary lemmatizer or a typo corrector.
export const fold=s=>String(s??'').toLocaleLowerCase('ru').replaceAll('ё','е');
const vowels='аеиоуыэюя';
function region(word,start=0){for(let i=start+1;i<word.length;i++)if(vowels.includes(word[i-1])&&!vowels.includes(word[i]))return i+1;return word.length;}
export function russianStem(value){
 const word=fold(value);if(!/^[а-я]+$/.test(word)||word.length<4)return word;
 const rvAt=word.search(/[аеиоуыэюя]/)+1;if(rvAt<=0)return word;
 const r1=region(word),r2=region(word,r1),prefix=word.slice(0,rvAt);let tail=word.slice(rvAt);
 const perfect=tail.replace(/(ившись|ывшись|ивши|ывши|ив|ыв)$/u,'').replace(/([ая])(вшись|вши|в)$/u,'$1');
 if(perfect!==tail)tail=perfect;
 else{
  tail=tail.replace(/с[яь]$/u,'');
  const adj=tail.replace(/(ими|ыми|его|ого|ему|ому|ее|ие|ые|ое|ей|ий|ый|ой|ем|им|ым|ом|их|ых|ую|юю|ая|яя|ою|ею)$/u,'');
  if(adj!==tail)tail=adj.replace(/(ивш|ывш|ующ)$/u,'').replace(/([ая])(ем|нн|вш|ющ|щ)$/u,'$1');
  else{
   const verb=tail.replace(/(ила|ыла|ена|ейте|уйте|ите|или|ыли|ей|уй|ил|ыл|им|ым|ен|ило|ыло|ено|ят|ует|уют|ит|ыт|ены|ить|ыть|ишь|ую|ю)$/u,'').replace(/([ая])(ла|на|ете|йте|ли|й|л|ем|н|ло|но|ет|ны|ть|ешь|нно)$/u,'$1');
   tail=verb!==tail?verb:tail.replace(/(иями|ями|ами|ией|иям|ием|иях|ев|ов|ие|ье|еи|ии|ей|ой|ий|ям|ем|ам|ом|ах|ях|ию|ью|ия|ья|а|е|и|й|о|у|ы|ь|ю|я)$/u,'');
  }
 }
 tail=tail.replace(/и$/u,'');let stem=prefix+tail;
 if(/ость?$/u.test(stem)){const suffix=stem.match(/ость?$/u)[0];if(stem.length-suffix.length>=r2)stem=stem.slice(0,-suffix.length);}
 if(/нн$/u.test(stem))stem=stem.slice(0,-1);else{stem=stem.replace(/ейше?$/u,'');if(/нн$/u.test(stem))stem=stem.slice(0,-1);else stem=stem.replace(/ь$/u,'');}
 return stem;
}
const stop=new Set(['и','в','на','для','по','с','из','к','как','что','это','о','об','а','но','или']);
export function tokens(text){return (fold(text).match(/[а-я]+|[a-z0-9]+(?:[-_][a-z0-9]+)*/gu)||[]).filter(t=>!stop.has(t));}
export function searchTerms(query){return [...new Set(tokens(query))].slice(0,12).map(word=>({word,stem:russianStem(word),russian:/^[а-я]+$/.test(word)}));}
export function prepareText(text){const words=tokens(text);return{words:new Set(words),stems:new Set(words.map(russianStem)),text:fold(text)};}
export function termMatch(term,prepared){if(prepared.words.has(term.word))return 3;if(term.russian&&term.stem.length>=3&&prepared.stems.has(term.stem))return 2;if(!term.russian&&term.word.length>=4&&prepared.text.includes(term.word))return 1;return 0;}
