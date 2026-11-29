mod faoe; mod lzw; mod reader; mod rs2; mod scn; mod slb; mod slt; mod tdf; mod trn; mod esb;

use std::fmt;

/// The container format of a data file, detected from its magic bytes.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Container {
    Rs2,
    Faoe,
    Unknown,
}

impl Container {
    pub fn detect(bytes: &[u8]) -> Self {
        match bytes.get(..4) {
            Some(rs2::MAGIC) => Container::Rs2,
            Some(faoe::MAGIC) => Container::Faoe,
            _ => Container::Unknown,
        }
    }
}

impl fmt::Display for Container {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(match self {
            Container::Rs2 => "RS2",
            Container::Faoe => "FAOE",
            Container::Unknown => "unknown",
        })
    }
}

/// Errors from parsing a data file.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Error {
    BadMagic,
    Truncated {
        what: &'static str,
        offset: usize,
    },
    EntryOutOfBounds {
        name: String,
        offset: u32,
        size: u32,
    },
    BadName {
        offset: usize,
    },
    Corrupt(&'static str),
}

impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Error::BadMagic => write!(f, "file does not start with the expected magic"),
            Error::Truncated { what, offset } => {
                write!(
                    f,
                    "file ends early while reading {what} at offset {offset:#x}"
                )
            }
            Error::EntryOutOfBounds { name, offset, size } => write!(
                f,
                "entry {name:?} ({size} bytes at {offset:#x}) runs past the end of the file"
            ),
            Error::BadName { offset } => write!(f, "entry name at offset {offset:#x} is not valid"),
            Error::Corrupt(what) => write!(f, "corrupt data: {what}"),
        }
    }
}

impl std::error::Error for Error {}

pub type Result<T> = std::result::Result<T, Error>;

use std::io::Write;
fn main() {
    let a: Vec<String> = std::env::args().collect();
    let path = &a[1]; let out = std::path::Path::new(&a[2]); std::fs::create_dir_all(out).unwrap();
    let bytes = std::fs::read(path).unwrap();
    let fname = std::path::Path::new(path).file_name().unwrap().to_str().unwrap();
    let plain = faoe::decode(&bytes, fname).expect("faoe");
    let ar = rs2::Archive::parse(&plain).expect("rs2");
    for e in ar.entries() {
        let data = &plain[e.offset as usize..(e.offset + e.size) as usize];
        let low = e.name.to_ascii_lowercase();
        if low.ends_with(".trn") {
            let t = trn::parse(data).expect("trn");
            let mut f = std::fs::File::create(out.join("heights.f32")).unwrap();
            for h in &t.heights { f.write_all(&h.to_le_bytes()).unwrap(); }
            let mut s = std::fs::File::create(out.join("surf.u8")).unwrap(); s.write_all(&t.surfaces).unwrap();
            let mut m = format!("{{\"size\":{},\"scale\":{},\"kind\":{},\"tiles\":[", t.size, t.scale, t.kind);
            for (i, tl) in t.tiles.iter().enumerate() { if i > 0 { m.push(','); } m.push_str(&format!("[{},{},{},{}]", tl.x, tl.z, tl.size, tl.texture)); }
            m.push_str("],\"tex\":[");
            for (i, tx) in t.textures.iter().enumerate() {
                if i > 0 { m.push(','); } m.push_str(&format!("{}", tx.size));
                let lv = 0;
                let mut g = std::fs::File::create(out.join(format!("tex{}.rgba", i))).unwrap(); g.write_all(&tx.rgba8(lv)).unwrap();
            }
            m.push_str("]}");
            std::fs::write(out.join("trn.json"), m).unwrap();
        } else if low.ends_with(".tdf") {
            let t = tdf::parse(data).expect("tdf");
            std::fs::write(out.join("tdf.txt"), format!("{:?}", t)).unwrap();
            let mut o = String::new();
            for (i, n) in t.nodes.iter().enumerate() { o.push_str(&format!("N {} {} {} {:?}\n", i, n.flags, n.width, n.links)); for c in &n.sections { o.push_str(&format!("S {} {} {} {} {} {} {} {} {}\n", c.center[0], c.center[1], c.center[2], c.edges[0][0], c.edges[0][1], c.edges[0][2], c.edges[1][0], c.edges[1][1], c.edges[1][2])); } }
            for (nm, l) in [("START", t.start), ("FINISH", t.finish)] { if let Some(l) = l { o.push_str(&format!("{} {:?} {:?} {:?} {}\n", nm, l.position, l.direction, l.across, l.width)); } }
            std::fs::write(out.join("tdf.lines"), o).unwrap();
        } else if low.ends_with(".esb") {
            match esb::parse(data) { Ok(eco) => {
                let mut o = String::new();
                for sp in &eco.species { o.push_str(&format!("P {} {} {} {}\n", sp.slot, sp.name.replace(' ', "_"), sp.height[0], sp.width[0])); }
                for ob in &eco.objects { let s = eco.species.iter().find(|q| q.slot == ob.species);
                    let (h, w) = s.map(|q| (q.height_of(ob.height), q.width_of(ob.width))).unwrap_or((0.0, 0.0));
                    o.push_str(&format!("O {} {} {} {} {} {}\n", ob.species, ob.position[0], ob.position[1], ob.position[2], h, w)); }
                std::fs::write(out.join("esb.lines"), o).unwrap(); }
              Err(err) => { eprintln!("esb {:?}", err); } }
        } else {
            std::fs::write(out.join(&e.name), data).unwrap();
        }
    }
}
