// English reading aid for the retained table view; references come from GUIDE.
import { GUIDE } from './guide.mjs';
const text = [
 ['Movement','Activate a group and choose an action: Deploy, Move, Disengage or Hold.',[
  ['Deploy from Reserves','Check that its Current Supply fits the Available Supply. From the Entry Edge, move the Leading Model up to its Speed and set the others In Coherency. Respect the enemy Zone of Influence.'],
  ['Move an Unengaged group','Choose the Leading Model, measure its path up to its Speed and set the others In Coherency. Do not cross enemy models, friendly models from other groups or Size 2+ terrain. Do not end within 1 inch of enemy Ground models. Check terrain and Flying exceptions.'],
  ['Disengage','Move the Engaged group out of reach of every enemy. Models that cannot leave are destroyed; if the leader cannot leave, Disengage fails and the leader is removed. The group cannot shoot or Charge in Assault this Round unless its Supply exceeds the combined Supply of the enemies it left.'],
  ['Hold and mark','Hold does nothing else but counts as an Activation. After activating, place the marker with Movement showing. When passing, also mark friendly groups on the table that have not activated.']]],
 ['Assault','Check Movement markers. Activate a group: Ranged Attack, Charge, Run or Hold. Groups in Reserves do not act.',[
  ['Choose a ranged target','Check Range, Line of Sight and the weapon’s Target type. An Unengaged attacker cannot shoot an Engaged group; an Engaged attacker may only shoot enemies it is Engaged with. Follow weapon exceptions.'],
  ['Resolve the Ranged Attack','Add up Rate of Attack dice and, if applicable, a Surge die. Roll to Hit; resolve Surge if the type matches; roll Armour and Evade only when allowed. Multiply the remaining dice by Damage and remove casualties. Fully resolve each weapon Batch before the next.'],
  ['Charge','Ground groups only. Declare all targets without needing Line of Sight. Roll 1D6 and add Speed unless an ability says otherwise. The leader must legally reach within 1 inch of all declared targets without Engaging others. If it fails, it stays put and its Activation ends. On success, prioritise base contact, then Engagement Range, then Coherency.'],
  ['Run, Hold and mark','Run is a normal move by an Unengaged group. Hold does nothing else. After an Activation, flip the marker to Assault. When passing, flip the markers of groups that have not activated.']]],
 ['Combat','Alternate Activations of Engaged groups. They must fight. Pass only when you have no eligible unactivated Engaged groups.',[
  ['Close Ranks (optional)','Move the leader up to 3 inches, ending closer to the enemy it is Engaged with, without creating new Engagements. Reposition the others to maximise base contact. Models already in base contact do not move.'],
  ['Choose attackers','Models in the Fighting Rank, within 1 inch of the enemy, and Supporting models touching a Fighting model of their group attack. Line of Sight is not required.'],
  ['Resolve attacks and casualties','Use the Ranged Attack dice sequence with Combat weapons. Choose one if a model has several. Evade only if an ability allows it. Remove models outside the ranks first, then Supporting and finally Fighting models; preserve models maintaining Engagement until last.'],
  ['Finish Activation','Remove the Activation Marker. A group with no enemies within 1 inch is no longer Engaged and cannot activate in this Phase if it has not already done so.']]],
 ['Scoring & Cleanup','',[
  ['Control markers','To contest: a group must be on the table, In Coherency, with a model within 3 inches, Line of Sight and the same elevation. Add the Current Supply of contesting groups. The higher total controls it. Unclear: decide together on a tie; Core Rules 8.9.1 and Quick Start p. 8 disagree. A zero-Supply group may control if no enemy contests. Flying, Burrowed and Structure groups cannot contest. Follow card exceptions. In the last Round, groups still in Reserves count as destroyed for scoring.'],
  ['Record points','Both players score simultaneously using their Mission Card. Update Victory Points with the result on the table.'],
  ['Check the end','The game ends on a special victory condition, when a player has no models on the table or groups in Reserves, or on the last Round. If a player has no forces left, manually add 10 VP to the survivor before finishing.'],
  ['End of Round effects','Resolve End of Round abilities. The player with the First Player Marker resolves their effects first; fully resolve each effect before the next.'],
  ['Cleanup & Refresh','Remove tokens and markers except Damage, Mission, faction control indicators and Stay in Play effects. Refresh Exhausted Tactical and Faction Cards.'],
  ['Determine initiative','The player with fewer VP receives the First Player Marker. On a tie, Roll-Off: each player rolls 2D6, totals them and rerolls ties. The winner receives the marker. Begin the next Round.']]]
];
export const GUIDE_EN = text.map(([title,summary,steps],i)=>({...GUIDE[i],title,summary,steps:steps.map(([heading,body],j)=>[heading,body,GUIDE[i].steps[j][2]])}));
