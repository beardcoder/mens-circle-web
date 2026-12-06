//! The plain text the host types (an event's description, a message to the
//! participants) as HTML: blank lines part paragraphs, lines that start with "- "
//! form a list, a single line break stays one. Everything is escaped.
use std::sync::LazyLock;

use regex::Regex;

use super::html::escape_html;

static LIST_ITEM: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^\s*[-–•*]\s+(.+)$").unwrap());
static PARAGRAPH: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"\r?\n\s*\r?\n").unwrap());

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TextBlock {
    pub list: bool,
    pub lines: Vec<String>,
}

pub fn text_blocks(text: &str) -> Vec<TextBlock> {
    PARAGRAPH
        .split(text.trim())
        .map(|p| p.lines().map(str::trim).filter(|l| !l.is_empty()).map(String::from).collect::<Vec<_>>())
        .filter(|lines| !lines.is_empty())
        .map(|lines| {
            if lines.iter().all(|l| LIST_ITEM.is_match(l)) {
                TextBlock { list: true, lines: lines.iter().map(|l| LIST_ITEM.captures(l).unwrap()[1].to_string()).collect() }
            } else {
                TextBlock { list: false, lines }
            }
        })
        .collect()
}

pub fn text_to_html(text: &str) -> String {
    text_blocks(text)
        .iter()
        .map(|b| {
            if b.list {
                format!("<ul>{}</ul>", b.lines.iter().map(|l| format!("<li>{}</li>", escape_html(l))).collect::<String>())
            } else {
                format!("<p>{}</p>", b.lines.iter().map(|l| escape_html(l)).collect::<Vec<_>>().join("<br>"))
            }
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn paragraphs_lists_and_escaping() {
        assert_eq!(
            text_to_html("Hallo\nWelt\n\n- eins\n- zwei\n\n<b>"),
            "<p>Hallo<br>Welt</p><ul><li>eins</li><li>zwei</li></ul><p>&lt;b&gt;</p>"
        );
        assert_eq!(text_to_html("  "), "");
    }
}
