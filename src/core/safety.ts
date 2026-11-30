/**
 * Deterministic safety rules. These are added by plain code regardless of what the model says,
 * so a weak or hallucinating model can never remove them.
 */
const RULES: { test: RegExp; warning: string }[] = [
  {
    test: /battery|lithium|li-ion|power ?bank|phone|smartphone|laptop|earbud|earphone|headphone|vape|e-?bike|scooter|tablet/i,
    warning:
      "Batteries: if the battery is swollen, hot, leaking or smells sweet or chemical, stop using the device. Do not open, pierce or charge it. Take it to a repair professional or battery recycling point.",
  },
  {
    test: /charger|adapter|adaptor|mains|plug|kettle|toaster|microwave|iron|heater|fan|lamp|appliance|mixer|blender|washing|fridge|oven|socket|extension|power supply|cable/i,
    warning:
      "Mains electricity can injure or kill. Unplug the device and wait before touching it. Do not open power supplies or anything that has been wet while it is plugged in.",
  },
  {
    test: /smoke|burning smell|burnt|spark|sparking|overheat|hot to touch|melted|shock/i,
    warning:
      "You described smoke, sparks, a burning smell, overheating or shocks. Stop using the item and unplug it now. Do not attempt a repair yourself.",
  },
  {
    test: /glass|cracked screen|shattered|broken screen|blade|knife|sharp/i,
    warning: "Cracked glass and sharp parts can cut. Wear gloves and eye protection and handle broken pieces carefully.",
  },
];

export const ALWAYS_WARNING =
  "A photograph and a description cannot reveal faults inside an object. Treat every cause here as a hypothesis until a test confirms it.";

export function standingWarnings(...texts: string[]): string[] {
  const blob = texts.join(" \n ");
  const out = RULES.filter((r) => r.test.test(blob)).map((r) => r.warning);
  return [...out, ALWAYS_WARNING];
}

export function mergeWarnings(standing: string[], model: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const w of [...standing, ...model]) {
    const k = w.toLowerCase().replace(/\W+/g, " ").trim();
    if (k && !seen.has(k)) {
      seen.add(k);
      out.push(w);
    }
  }
  return out;
}

/**
 * Hazards that end the diagnostic workflow outright (brief, Part 7): stop, warn, do not continue,
 * recommend a qualified professional, give no disassembly instructions.
 * Deterministic on purpose: it runs on the user's own words before any model is called.
 */
const SEVERE: { test: RegExp; message: string }[] = [
  {
    test: /swollen|swelling|bulging|bulged|puffed|puffy|ballooned|expanded battery|battery (is )?(leaking|hot|burning)|leaking battery/i,
    message: "A swollen, hot or leaking battery can catch fire. Stop using the device, do not charge, press or open it, and place it on a non-flammable surface away from anything combustible.",
  },
  {
    test: /smok(e|ing)|on fire|caught fire|flames?|burning smell|burnt smell|smell(s)? (of )?burn|sparks?|sparking|arcing/i,
    message: "Smoke, flames, sparks or a burning smell mean the item is unsafe. Unplug it only if you can do so safely, move away from it, and do not use it again.",
  },
  {
    test: /gas (smell|leak)|smell(s)? (of )?gas|leaking gas|gas appliance|gas (cooker|stove|heater|oven)|carbon monoxide/i,
    message: "Possible gas hazard. Do not operate switches or flames. Ventilate the area, leave, and contact your gas supplier or emergency services.",
  },
  {
    test: /electric(al)? shock|got shocked|shocked me|tingl(e|ing) when (i )?touch|live wire|exposed wire|exposed mains/i,
    message: "An electric shock or exposed live wiring is dangerous. Do not touch the item. Disconnect power at the supply if you can do so safely.",
  },
  {
    test: /melted|melting|burn(ed|t)? (mark|through)|pressuri[sz]ed|pressure (vessel|cooker|tank)|compressor/i,
    message: "Melted parts, burn marks or pressurised equipment should be assessed by a professional before any further use.",
  },
];

export const PROFESSIONAL_ADVICE =
  "MEND has stopped this investigation. Please do not try to diagnose or repair this yourself. Contact a qualified repair technician, the manufacturer, or your local emergency or utility service as appropriate.";

/** Returns a stop message if the text describes a severe hazard, otherwise null. */
export function severeHazard(...texts: string[]): string | null {
  const blob = texts.join(" \n ");
  const hit = SEVERE.find((r) => r.test.test(blob));
  return hit ? hit.message : null;
}
