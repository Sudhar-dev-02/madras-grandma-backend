const { Counter } = require('../models');

async function nextId(name, prefix, session) {
  const options = { new: true, upsert: true };
  if (session) options.session = session;
  const c = await Counter.findOneAndUpdate(
    { _id: name },
    { $inc: { value: 1 } },
    options
  );
  return prefix + String(c.value).padStart(6, '0');
}

module.exports = { nextId };

