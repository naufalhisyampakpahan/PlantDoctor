import ports from '../art/ports.json' with {type:'json'};
export {ports};

export const routes=[
 {id:"feed",from:"feed",to:"hxFeed",via:[[-2.85,.86,-2.26],[-.925,.86,-2.26]],kind:"product"},
 {id:"product",from:"hxProduct",to:"product",via:[[.856,1.12,-1.83],[.856,2.51,-1.83],[6,2.51,-1.83],[6,1.12,-1.83]],kind:"product"},
 {id:"suction",to:"pumpSuction",via:[[3.78,1.36,-3.87],[3.78,1.36,-1.26],[3.78,.57,-1.26],[3.78,.57,-.73]],kind:"cooling"},
 {id:"discharge",from:"pumpDischarge",to:"hxCooling",via:[[2.9,1.56,-.81],[2.9,1.56,-2.17],[2.9,.61,-2.17],[.22,.61,-2.17]],kind:"cooling"},
 {id:"return",from:"hxReturn",via:[[-.14,.62,-2.70],[.49,.62,-2.70],[.49,1.36,-2.70],[.49,1.36,-3.87]],kind:"return"}
];
export function routePoints({from,to,via}) {
 return [...(from?[ports[from].face]:[]),...via,...(to?[ports[to].face]:[])];
}
