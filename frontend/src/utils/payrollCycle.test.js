import test from "node:test";
import assert from "node:assert/strict";
import { payrollCycle, payrollCorrectionError, payrollProcessingError } from "./payrollCycle.js";
const key = d => [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
test("December activates the new cycle and earlier months retain calendar periods",()=>{
 assert.equal(key(payrollCycle(2026,11).start),"2026-11-01");
 assert.equal(key(payrollCycle(2026,12).start),"2026-11-26");
 assert.equal(key(payrollCycle(2026,12).end),"2026-12-25");
 assert.equal(key(payrollCycle(2027,1).start),"2026-12-26");
 assert.equal(key(payrollCycle(2028,3).start),"2028-02-26");
});
test("processing opens on the 26th in India, including the midnight boundary",()=>{
 assert.notEqual(payrollProcessingError(2026,12,new Date("2026-12-25T18:29:59Z")),"");
 assert.equal(payrollProcessingError(2026,12,new Date("2026-12-25T18:30:00Z")),"");
 assert.equal(payrollCorrectionError("2026-12-24",new Date("2026-12-25T18:29:59Z")),"");
 assert.notEqual(payrollCorrectionError("2026-12-24",new Date("2026-12-25T18:30:00Z")),"");
});
