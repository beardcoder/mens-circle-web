//! The HTML of the site, as maud functions: recipes (`ui`), icons, the shared components,
//! the motifs (`brand`) and the event summary. Views get everything as arguments: they
//! never read the store or call a service. Classes are complete static strings in the
//! markup (Tailwind reads `src/views/`); scripts hook onto `data-*` attributes.
pub mod brand;
pub mod components;
pub mod event_summary;
pub mod icons;
pub mod ui;
