///|
/// A non-serializable value or exception from three.js toJSON().
#derive(Debug)
pub suberror SerializationError {
  SerializationError(String)
}
