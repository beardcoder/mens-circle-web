/// "Musterstraße 1, 94315 Straubing", from whichever parts are set.
pub fn full_address(street: &str, postal_code: &str, city: &str) -> String {
    let town = [postal_code, city].iter().filter(|s| !s.is_empty()).copied().collect::<Vec<_>>().join(" ");

    [street, town.as_str()].iter().filter(|s| !s.is_empty()).copied().collect::<Vec<_>>().join(", ")
}

/// A phone number as `tel:` and wa.me take it.
pub struct PhoneLinks {
    pub tel: String,
    pub whatsapp: String,
}

/// Digits with the country code (German numbers assumed); None for anything too short.
pub fn phone_links(phone: &str) -> Option<PhoneLinks> {
    let digits: String = phone.chars().filter(|c| c.is_ascii_digit() || *c == '+').collect();

    if digits.chars().filter(char::is_ascii_digit).count() < 6 {
        return None;
    }

    let international = if digits.starts_with('+') {
        digits
    } else if let Some(rest) = digits.strip_prefix("00") {
        format!("+{rest}")
    } else {
        format!("+49{}", digits.strip_prefix('0').unwrap_or(&digits))
    };

    Some(PhoneLinks { tel: format!("tel:{international}"), whatsapp: format!("https://wa.me/{}", &international[1..]) })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn addresses_and_phones() {
        assert_eq!(full_address("Musterstraße 1", "94315", "Straubing"), "Musterstraße 1, 94315 Straubing");
        assert_eq!(full_address("", "", "Straubing"), "Straubing");
        assert_eq!(phone_links("0151 2607 2643").unwrap().tel, "tel:+4915126072643");
        assert_eq!(phone_links("0049 151 1234567").unwrap().whatsapp, "https://wa.me/491511234567");
        assert!(phone_links("123").is_none());
    }
}
