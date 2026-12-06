//! Builds what the binary embeds: the stylesheet (Tailwind standalone CLI over
//! `assets/styles/global.css`, reading classes from `src/views` and
//! `assets/scripts`), a table of the hashed assets served under `/assets/`, and a
//! table of `public/`, served at the root. Everything is compiled into the binary,
//! so one file runs anywhere.
use std::env;
use std::fmt::Write as _;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

use sha2::{Digest, Sha256};

fn mime(path: &Path) -> &'static str {
    match path.extension().and_then(|e| e.to_str()).unwrap_or("") {
        "css" => "text/css; charset=utf-8",
        "js" => "text/javascript; charset=utf-8",
        "json" => "application/json; charset=utf-8",
        "webmanifest" => "application/manifest+json; charset=utf-8",
        "html" => "text/html; charset=utf-8",
        "txt" => "text/plain; charset=utf-8",
        "xml" => "application/xml; charset=utf-8",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "ico" => "image/x-icon",
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "avif" => "image/avif",
        "woff2" => "font/woff2",
        "pdf" => "application/pdf",
        _ => "application/octet-stream",
    }
}

fn files(dir: &Path, out: &mut Vec<PathBuf>) {
    let Ok(entries) = fs::read_dir(dir) else { return };
    let mut entries: Vec<_> = entries.flatten().map(|e| e.path()).collect();

    entries.sort();

    for path in entries {
        if path.is_dir() {
            files(&path, out);
        } else if !path.file_name().is_some_and(|n| n.to_string_lossy().starts_with('.')) {
            out.push(path);
        }
    }
}

fn tailwind_bin(root: &Path) -> Option<PathBuf> {
    if let Ok(bin) = env::var("TAILWINDCSS") {
        return Some(PathBuf::from(bin));
    }

    let local = root.join("bin/tailwindcss");

    if local.exists() {
        return Some(local);
    }

    Command::new("tailwindcss").arg("--help").output().ok().map(|_| PathBuf::from("tailwindcss"))
}

/// The stylesheet; without the CLI an empty one and a warning (tests need no CSS),
/// unless `REQUIRE_CSS` is set (release builds, CI, the image).
fn build_css(root: &Path, out: &Path) -> Vec<u8> {
    let target = out.join("site.css");

    match tailwind_bin(root) {
        Some(bin) => {
            let status = Command::new(&bin)
                .current_dir(root)
                .args(["-i", "assets/styles/global.css", "-o"])
                .arg(&target)
                .arg("--minify")
                .status()
                .unwrap_or_else(|e| panic!("running {}: {e}", bin.display()));

            assert!(status.success(), "tailwindcss failed");
        }
        None => {
            assert!(env::var("REQUIRE_CSS").is_err(), "REQUIRE_CSS is set but no Tailwind CLI was found: run scripts/tailwind.sh");
            println!("cargo::warning=No Tailwind CLI (scripts/tailwind.sh): building without a stylesheet");
            fs::write(&target, b"").unwrap();
        }
    }

    fs::read(&target).unwrap()
}

fn short_hash(bytes: &[u8]) -> String {
    hex(&Sha256::digest(bytes)[..5])
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().fold(String::new(), |mut s, b| {
        let _ = write!(s, "{b:02x}");
        s
    })
}

fn main() {
    let root = PathBuf::from(env::var("CARGO_MANIFEST_DIR").unwrap());
    let out = PathBuf::from(env::var("OUT_DIR").unwrap());

    for watched in ["assets", "public", "src/views", "build.rs"] {
        println!("cargo::rerun-if-changed={watched}");
    }

    println!("cargo::rerun-if-env-changed=TAILWINDCSS");
    println!("cargo::rerun-if-env-changed=REQUIRE_CSS");

    let css = build_css(&root, &out);
    let mut code = String::from(
        "/// Hashed assets: (logical name, URL path, bytes, content type).\npub static HASHED: &[(&str, &str, &[u8], &str)] = &[\n",
    );
    let css_url = format!("/assets/site.{}.css", short_hash(&css));

    writeln!(code, "    (\"site.css\", {css_url:?}, include_bytes!({:?}), \"text/css; charset=utf-8\"),", out.join("site.css")).unwrap();

    // Fonts, images and browser scripts: served under /assets/ with their hash, immutable.
    for dir in ["fonts", "images", "scripts"] {
        let mut list = Vec::new();

        files(&root.join("assets").join(dir), &mut list);

        for path in list.iter().filter(|p| !matches!(p.extension().and_then(|e| e.to_str()), Some("md" | "jpg"))) {
            let bytes = fs::read(path).unwrap();
            let logical = path.strip_prefix(root.join("assets")).unwrap().to_string_lossy().replace('\\', "/");
            let stem = path.file_stem().unwrap().to_string_lossy();
            let ext = path.extension().map(|e| e.to_string_lossy().to_string()).unwrap_or_default();
            let url = format!("/assets/{stem}.{}.{ext}", short_hash(&bytes));

            writeln!(code, "    ({logical:?}, {url:?}, include_bytes!({path:?}), {:?}),", mime(path)).unwrap();
        }
    }

    code.push_str("];\n\n/// `public/`: (URL path, bytes, content type, ETag).\npub static PUBLIC: &[(&str, &[u8], &str, &str)] = &[\n");

    let mut list = Vec::new();

    files(&root.join("public"), &mut list);

    for path in &list {
        let bytes = fs::read(path).unwrap();
        let url = format!("/{}", path.strip_prefix(root.join("public")).unwrap().to_string_lossy().replace('\\', "/"));
        let etag = format!("\"{}\"", short_hash(&bytes));

        writeln!(code, "    ({url:?}, include_bytes!({path:?}), {:?}, {etag:?}),", mime(path)).unwrap();
    }

    code.push_str("];\n");
    fs::write(out.join("assets.rs"), code).unwrap();
}
