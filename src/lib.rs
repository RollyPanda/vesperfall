//! The rules of combat. The browser supplies intent, never the outcome of a hit.
//! Simulation advances at 90 Hz, regardless of rendering rate.
#![deny(unsafe_code)]

#[allow(unsafe_code, dead_code)] // Export names via no_mangle, no unsafe Rust blocks.
mod api;
mod arts;
mod enemy;
mod maze;
mod orders;
mod player;
mod revenant;
mod sim;
#[cfg(test)]
mod tests;
mod types;
