export const isEmail = (v = '') => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim());
export const isPhone = (v = '') => /^[+()\-\s\d]{7,20}$/.test(v.trim());

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
export const VIDEO_TYPES = ['video/mp4', 'video/webm'];
export const AUDIO_TYPES = ['audio/mpeg', 'audio/ogg', 'audio/mp4'];

/** Returns an error message, or null when the file is acceptable. */
export function validateFile(file, { types = IMAGE_TYPES, maxMB = 5 } = {}) {
  if (!file) return 'No file selected';
  if (!types.includes(file.type)) {
    return `${file.name}: unsupported type. Allowed: ${types.map((t) => t.split('/')[1]).join(', ')}`;
  }
  if (file.size > maxMB * 1024 * 1024) return `${file.name}: file is larger than ${maxMB} MB`;
  return null;
}

/** Validate a plain object against { field: [ [testFn, message], ... ] } rules. */
export function validate(values, rules) {
  const errors = {};
  for (const [field, checks] of Object.entries(rules)) {
    for (const [test, message] of checks) {
      if (!test(values[field] ?? '', values)) {
        errors[field] = message;
        break;
      }
    }
  }
  return errors;
}

export const required = (v) => String(v ?? '').trim().length > 0;
export const minLen = (n) => (v) => String(v ?? '').trim().length >= n;