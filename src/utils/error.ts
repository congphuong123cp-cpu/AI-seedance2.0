/**
 * Safely extracts a human-readable error message from various error object formats.
 * Prevents '[object Object]' from being displayed.
 */
export const getErrorMessage = (error: any): string => {
  if (!error) return '未知错误';
  if (typeof error === 'string') return error;
  
  // Helper to safely stringify objects
  const safeStringify = (obj: any) => {
    try {
      const s = JSON.stringify(obj);
      return s === '{}' ? String(obj) : s;
    } catch (e) {
      return String(obj);
    }
  };

  // Check for common error properties, ensuring they are strings
  const msg = error.message || error.error || error.details || error.err || error.reason;
  if (msg) {
    if (typeof msg === 'string') return msg;
    return safeStringify(msg);
  }
  
  // Handle nested data/response structures
  if (error.data?.message && typeof error.data.message === 'string') return error.data.message;
  if (error.response?.data?.message && typeof error.response.data.message === 'string') return error.response.data.message;

  // If it's an Error object, it might have non-enumerable properties
  if (error instanceof Error) return error.message;

  // Try to stringify the whole thing
  const stringified = safeStringify(error);
  if (stringified !== '[object Object]' && stringified !== '{}') return stringified;

  // If it's an object but we still don't have a good string, try to list keys
  if (typeof error === 'object' && error !== null) {
    const keys = Object.keys(error);
    if (keys.length > 0) {
      return `Error object (keys: ${keys.join(', ')})`;
    }
  }

  return String(error);
};
