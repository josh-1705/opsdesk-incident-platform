const mongoose = require('mongoose');

const counterSchema = new mongoose.Schema({
  _id: {
    type: String,
    required: true,
  },
  seq: {
    type: Number,
    default: 1000,
  },
});

const Counter = mongoose.model('Counter', counterSchema);

async function getNextIncidentId() {
  const counter = await Counter.findByIdAndUpdate(
    'incidentId',
    { $inc: { seq: 1 } },
    {
      returnDocument: 'after',
      upsert: true,
      setDefaultsOnInsert: true,
    }
  );

  // Ensure counter starts above 1000 on initial upsert
  if (counter.seq <= 1000) {
    const adjusted = await Counter.findByIdAndUpdate(
      'incidentId',
      { $set: { seq: 1001 } },
      { returnDocument: 'after' }
    );
    return `INC-${adjusted.seq}`;
  }

  return `INC-${counter.seq}`;
}

module.exports = { Counter, getNextIncidentId };
