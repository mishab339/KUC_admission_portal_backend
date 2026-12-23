require('reflect-metadata');
const test=require('node:test');
const assert=require('node:assert/strict');
const {validateSayResult}=require('../src/modules/academics/services/say-examination');
const {requireWindow}=require('../src/modules/applications/services/application-state');
const {AllotmentClaudeEngineService}=require('../src/modules/allotment/services/allotment-engine.claude.service');
const {AcademicService}=require('../src/modules/academics/services/academic.service');
const registration={key:'supplementary_registration',startsAt:new Date('2025-06-01T00:00:00+05:30')};
const now=new Date('2025-07-01T00:00:00+05:30');
const marks={isSayExamination:true,hasPassedSay:true,passingMonthYear:'07/2025',numberOfAppearance:2};
test('SAY needs a confirmed current passing result, including the extra appearance',()=>{
 validateSayResult(marks,registration,now);
 validateSayResult({},registration,now);
 validateSayResult({isSayExamination:false},registration,now);
 validateSayResult({}, {key:'application_registration'},now);
 for(const patch of [{hasPassedSay:false},{hasPassedSay:undefined},{passingMonthYear:'12/2024'},{passingMonthYear:'08/2025'},{passingMonthYear:'00/2025'},{numberOfAppearance:1}]){
 assert.throws(()=>validateSayResult({...marks,...patch},registration,now));
 }
 assert.throws(()=>validateSayResult(marks,{key:'application_registration'},now));
});
test('supplementary registration does not open option correction',async()=>{
 const manager={findOne:async(type,{where})=>where.key===registration.key?{...registration,isActive:true,endsAt:new Date(Date.now()+60000)}:null};
 assert.equal((await requireWindow(manager)).key,registration.key);
 await assert.rejects(requireWindow(manager,'option_edit'),/closed/);
});
test('stores SAY separately from the examination type and uses the submitted marks',async()=>{
 const service=new AcademicService();
 service.validateAndCalculateAcademicMarks=async()=>({totalObtainedMark:450,totalMaxMark:600,normalizedEnglishMark:80,enrichedMarks:[]});
 const manager={findOne:async()=>null, create:(entity,row)=>row,save:async(entity,row)=>row};
 const summary=await service.submitUgAcademic('application',{...marks,registerNumber:'A',typeOfExamination:'regular',subjectMarks:[{}]},manager);
 assert.equal(summary.isSayExamination,true);
 assert.equal(summary.typeOfExamination,'regular');
 assert.equal(summary.numberOfAppearance,2);
 assert.equal(summary.totalObtainedMark,450);
});
test('SAY applicants are restricted to the matching supplementary year',async()=>{
 const engine=new AllotmentClaudeEngineService();
 const manager={find:async(entity,query)=>{
 assert.deepEqual(query.where,{levelType:'12TH',isSayExamination:true});
 return [{applicationId:'current',passingMonthYear:'06/2025'},{applicationId:'other',passingMonthYear:'06/2024'}];
 }};
 for(const round of ['TRIAL','FIRST_ALLOTMENT','SECOND_ALLOTMENT','THIRD_ALLOTMENT','SPECIAL_SC_ST','SPOT_ADMISSION','SUPPLEMENTARY']){
 const excluded=await engine.loadRestrictedSayApplications(manager,round,'2025-2026');
 assert.equal(excluded.has('current'),round!=='SUPPLEMENTARY');
 assert.equal(excluded.has('other'),true);
 }
});
test('supplementary allotment cannot run while supplementary registration is open',async()=>{
 const manager={findOne:async type=>type.name==='AllotmentRound'?{status:'VACANCY_PREPARED',roundType:'SUPPLEMENTARY'}:{...registration,isActive:true,endsAt:new Date(Date.now()+60000)}};
 const engine=new AllotmentClaudeEngineService({transaction:(_,work)=>work(manager)});
 await assert.rejects(engine.executeAllotment('round','2025-2026'),/Close supplementary registration/);
});
