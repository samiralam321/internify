// Whether the fit check is on, and how many checks a day are allowed.
const whole = (/** @type {string | undefined} */ v, /** @type {number} */ other) => (/^\d{1,5}$/.test(v ?? '') ? Number(v) : other);
/** Checks one student gets in a day, and all students together. The second one caps the bill. */
export const perStudent = () => whole(process.env.FIT_PER_STUDENT, 5);
export const perDay = () => whole(process.env.FIT_PER_DAY, 100);
/** Off until the site's owner adds a key, or when they set a limit to 0. */
export const fitIsOn = () => Boolean(process.env.ANTHROPIC_API_KEY) && perStudent() > 0 && perDay() > 0;
