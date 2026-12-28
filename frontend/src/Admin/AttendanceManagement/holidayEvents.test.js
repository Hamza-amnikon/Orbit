import test from "node:test";
import assert from "node:assert/strict";
import { getActiveHolidayEvents, holidayAppliesToLocation } from "./holidayEvents.js";
const locations = [{ locationCode: "TUR", locationName: "Turbhe" }, { locationCode: "DXB", locationName: "Dubai" }];
test("only active holidays are included and retain their location scope", () => {
 const result=getActiveHolidayEvents([
  {eventId:1,eventName:"Christmas",eventDate:"2026-12-25",eventType:"Public Holiday",status:"Active",locationCode:"TUR"},
  {eventId:2,eventName:"Inactive",eventDate:"2026-12-25",eventType:"Public Holiday",status:"Inactive",locationCode:"TUR"},
  {eventId:3,eventName:"Meeting",eventDate:"2026-12-25",eventType:"Meeting",status:"Active",locationCode:"TUR"},
 ]);
 assert.equal(result.length,1);assert.equal(result[0].locationCode,"TUR");assert.equal(result[0].date,"2026-12-25");
});
test("Turbhe holiday matches location name or code",()=>{
 assert.ok(holidayAppliesToLocation({locationCode:"TUR"}," turbhe ",locations));
 assert.ok(holidayAppliesToLocation({locationCode:"TUR"},"tur",locations));
});
test("Turbhe holiday does not apply to Dubai or unknown location",()=>{
 assert.equal(holidayAppliesToLocation({locationCode:"TUR"},"Dubai",locations),false);
 assert.equal(holidayAppliesToLocation({locationCode:"TUR"},null,locations),false);
});
test("explicit global holidays apply to every location",()=>{
 for(const locationCode of ["","ALL","GLOBAL","*"])assert.ok(holidayAppliesToLocation({locationCode},"Dubai",locations));
});
