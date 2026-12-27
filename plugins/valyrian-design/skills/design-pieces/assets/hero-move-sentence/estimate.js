/** The quote rule. No DOM and no guesses: every number comes from the rates the client passes. */
export const RATES = {
  currency: '£',
  personHour: 40,      // one person for one hour
  van: 120,            // one van for the day
  stairsPerFloor: 14,
  hoursPerFloor: 0.5,  // extra time for every floor above the ground
  roundTo: 10,
  homes: [
    { id: 'studio', label: 'studio flat', people: 2, vans: 1, hours: 3, boxes: 15, picture: 'studio' },
    { id: 'one', label: 'one-bed flat', people: 2, vans: 1, hours: 4, boxes: 25, picture: 'one' },
    { id: 'two', label: 'two-bed flat', people: 2, vans: 1, hours: 5, boxes: 40, picture: 'two' },
    { id: 'three', label: 'three-bed house', people: 3, vans: 1, hours: 7, boxes: 65, picture: 'three' },
    { id: 'four', label: 'four-bed house', people: 4, vans: 2, hours: 8, boxes: 90, picture: 'four' },
  ],
  floors: [
    { id: '0', label: 'ground floor', above: 0 }, { id: '1', label: 'first floor', above: 1 },
    { id: '2', label: 'second floor', above: 2 }, { id: '3', label: 'third floor', above: 3 },
    { id: '4', label: 'fourth floor', above: 4 },
  ],
  when: [
    { id: 'soon', label: 'this month', factor: 1.1, why: 'short notice adds 10%' },
    { id: 'next', label: 'next month', factor: 1, why: '' },
    { id: 'flexible', label: 'whenever suits you', factor: 0.95, why: 'a flexible date takes off 5%' },
  ],
};

const pick = (list, id, what) => {
  const found = list.find((item) => item.id === id);
  if (!found) throw new RangeError(`No such ${what}: ${id}`);
  return found;
};
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const hoursText = (h) => (h === 1 ? '1 hour' : `${+h.toFixed(2)} hours`);

export function estimate(choice, rates = RATES) {
  const home = pick(rates.homes, choice.home, 'home');
  const floor = pick(rates.floors, choice.floor, 'floor');
  const when = pick(rates.when, choice.when, 'date');
  const hours = home.hours + floor.above * rates.hoursPerFloor;
  const exact = (hours * home.people * rates.personHour + home.vans * rates.van) * when.factor;
  const total = Math.round(exact / rates.roundTo) * rates.roundTo;
  const stairs = floor.above * rates.stairsPerFloor;
  const money = (n) => `${rates.currency}${n.toLocaleString('en-GB')}`;
  return {
    total, hours, stairs, home, floor, when,
    price: `About ${money(total)}`,
    crew: `${plural(home.people, 'person', 'people')}, ${plural(home.vans, 'van')}, about ${hoursText(hours)}.`,
    load: `About ${plural(home.boxes, 'box', 'boxes')}${stairs ? `, down ${plural(stairs, 'stair')}` : ', no stairs'}.`,
    rule: `${hoursText(hours)} × ${plural(home.people, 'person', 'people')} × ${money(rates.personHour)}, plus ${plural(home.vans, 'van')} at ${money(rates.van)}${when.why ? `; ${when.why}` : ''}. Rounded to the nearest ${money(rates.roundTo)}.`,
  };
}
