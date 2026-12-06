//! Titles are wrapped word by word on the server (each word a box with its index),
//! so their lines break the same everywhere; it splits on ordinary white space only,
//! so a no-break space keeps a dash bound to its word, and tags pass through untouched.

pub struct Words {
    pub html: String,
    pub count: usize,
}

/// Word boxes for a title given as HTML.
pub fn split_words(html: &str) -> Words {
    let mut count = 0;
    let mut out = String::new();
    let mut rest = html.trim();

    while !rest.is_empty() {
        if rest.starts_with('<') {
            let end = rest.find('>').map(|i| i + 1).unwrap_or(rest.len());

            out.push_str(&rest[..end]);
            rest = &rest[end..];
            continue;
        }

        let end = rest.find('<').unwrap_or(rest.len());
        let text = &rest[..end];
        let mut word = String::new();

        for c in text.chars() {
            if matches!(c, ' ' | '\t' | '\n' | '\r') {
                if !word.is_empty() {
                    out.push_str(&format!("<span data-word class=\"inline-block\" style=\"--i: {count}\">{word}</span>"));
                    count += 1;
                    word.clear();
                }
                out.push(c);
            } else {
                word.push(c);
            }
        }

        if !word.is_empty() {
            out.push_str(&format!("<span data-word class=\"inline-block\" style=\"--i: {count}\">{word}</span>"));
            count += 1;
        }

        rest = &rest[end..];
    }

    Words { html: out, count }
}

/// Word boxes for a plain-text title (escaped first).
pub fn split_text(text: &str) -> Words {
    split_words(&text.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;"))
}

/// `--enter-delay` for the `n`th piece (from 0) after a title.
pub fn after_words(_count: usize, n: usize) -> String {
    format!("--enter-delay: {:.2}s", 0.08 + n as f64 * 0.08)
}

/// A title as its lead and its last word, which pages set in the accent.
pub fn accent_last_word(title: &str) -> (String, String) {
    let text = title.trim();

    match text.rfind(' ') {
        Some(at) => (text[..at].to_string(), text[at + 1..].to_string()),
        None => (text.to_string(), String::new()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn wraps_words_and_keeps_tags() {
        let w = split_words("Ein <em>Abend</em> am\u{a0}Feuer");

        assert_eq!(w.count, 3);
        assert_eq!(
            w.html,
            "<span data-word class=\"inline-block\" style=\"--i: 0\">Ein</span> <em><span data-word class=\"inline-block\" style=\"--i: 1\">Abend</span></em> <span data-word class=\"inline-block\" style=\"--i: 2\">am\u{a0}Feuer</span>"
        );
        assert_eq!(after_words(3, 1), "--enter-delay: 0.16s");
        assert_eq!(accent_last_word("Männerkreis in Straubing"), ("Männerkreis in".into(), "Straubing".into()));
    }
}
