// One assessment per activity, except the military-student club (three fixed cohorts).
export function isMilitaryClub(kind,label){
 const name=String(label??'').normalize('NFKC').replace(/[\s\u200B-\u200D\uFEFF]/g,'');
 return kind==='club'&&name.includes('นักศึกษาวิชาทหาร');
}
export function militaryYear(student,details={}){
 const overrides=details.militaryYears||{};
 if(Object.hasOwn(overrides,student.id)){
  const year=Number(overrides[student.id]);if([1,2,3].includes(year))return year;
 }
 const grade=Number(student.grade);return [4,5,6].includes(grade)?grade-3:null;
}
export function assessmentGroups(data,details={}){
 const students=data.students||[];
 if(!isMilitaryClub(data.kind,data.label))return [{label:'',students}];
 const groups=[1,2,3].map(year=>({label:'ปี '+year,students:[]}));
 for(const student of students){const year=militaryYear(student,details);if(!year)throw Error('กรุณาระบุชั้นปี นศท. ให้ครบทุกคนในหน้าแบบประเมินก่อนดาวน์โหลด');groups[year-1].students.push(student);}
 return groups;
}
