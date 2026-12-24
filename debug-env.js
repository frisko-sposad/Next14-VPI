console.log('NEXT_OUTPUT_EXPORT:', process.env.NEXT_OUTPUT_EXPORT);
console.log(
  'NEXT_PUBLIC_* vars:',
  Object.keys(process.env).filter((k) => k.startsWith('NEXT_PUBLIC_')),
);
