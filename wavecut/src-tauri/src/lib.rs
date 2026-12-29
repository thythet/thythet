//! Native editor request handling. The trusted desktop shell owns file selection.
pub mod effects;
#[cfg(any(windows, target_os = "macos"))]
pub mod runtime;
pub mod protocol;
#[cfg(any(windows, target_os = "macos"))]
pub mod editor;
#[cfg(any(windows, target_os = "macos"))]
mod recovery;
#[cfg(all(target_os = "macos", not(feature = "public-audio")))]
mod stretch;
#[cfg(all(test, any(windows, target_os = "macos")))]
mod quality;
