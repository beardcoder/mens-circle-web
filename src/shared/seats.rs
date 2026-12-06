//! How full the circle is, for the seat bar under a date and in the registration panel.

pub fn free_seat_label(free: i64) -> String {
    match free {
        f if f <= 0 => "Ausgebucht".into(),
        1 => "Noch 1 Platz frei".into(),
        f => format!("Noch {f} Plätze frei"),
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Seats {
    pub total: i64,
    pub free: i64,
}

/// Taken seats as a share of all seats (0–1), or None when there is nothing to show.
pub fn seat_fill(seats: Option<Seats>) -> Option<f64> {
    let s = seats.filter(|s| s.total >= 1)?;
    let free = s.free.clamp(0, s.total);

    Some((s.total - free) as f64 / s.total as f64)
}

/// The chairs of an evening as a row of slots: `true` for a taken chair, taken ones
/// first. Above 24 chairs each slot stands for a share of the group.
pub fn seat_slots(seats: Option<Seats>) -> Option<Vec<bool>> {
    let fill = seat_fill(seats)?;
    let total = seats?.total.min(24);
    // JavaScript's Math.round: halves round up.
    let taken = (fill * total as f64 + 0.5).floor() as i64;

    Some((0..total).map(|i| i < taken).collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn labels_and_slots() {
        assert_eq!(free_seat_label(0), "Ausgebucht");
        assert_eq!(free_seat_label(1), "Noch 1 Platz frei");
        assert_eq!(free_seat_label(3), "Noch 3 Plätze frei");
        assert_eq!(seat_slots(Some(Seats { total: 4, free: 1 })), Some(vec![true, true, true, false]));
        assert_eq!(seat_slots(Some(Seats { total: 48, free: 24 })).unwrap().iter().filter(|t| **t).count(), 12);
        assert_eq!(seat_slots(None), None);
        assert_eq!(seat_fill(Some(Seats { total: 0, free: 0 })), None);
    }
}
