package ch.duartesantos.opengym;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertThrows;
import static org.junit.Assert.assertTrue;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.zip.CRC32;
import java.util.zip.GZIPOutputStream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

/** The recipe itself is written by scripts/android/apk-recipe.mjs; here one is made by hand. */
public class ApkPatchTest {
    @Rule public TemporaryFolder tmp = new TemporaryFolder();

    private static byte[] noise(int seed, int size) {
        byte[] b = new byte[size];
        new Random(seed).nextBytes(b);
        return b;
    }

    /** A zip of stored files, and where the data of each sits in it. */
    private static byte[] zip(List<long[]> parts, byte[]... files) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ZipOutputStream z = new ZipOutputStream(out);
        int at = 0;
        for (int i = 0; i < files.length; i++) {
            CRC32 crc = new CRC32();
            crc.update(files[i]);
            ZipEntry e = new ZipEntry("f" + i);
            e.setMethod(ZipEntry.STORED);
            e.setSize(files[i].length);
            e.setCompressedSize(files[i].length);
            e.setCrc(crc.getValue());
            z.putNextEntry(e);
            z.write(files[i]);
            z.closeEntry();
            at += 30 + 2;
            parts.add(new long[] { at, files[i].length, crc.getValue() });
            at += files[i].length;
        }
        z.close();
        return out.toByteArray();
    }

    private static byte[] recipe(byte[] apk, List<long[]> parts) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        DataOutputStream d = new DataOutputStream(new GZIPOutputStream(out));
        d.writeUTF(ApkPatch.MAGIC);
        d.writeLong(apk.length);
        d.writeInt(parts.size());
        for (long[] p : parts) for (long v : p) d.writeInt((int) v);
        int at = 0;
        for (long[] p : parts) {
            d.write(apk, at, (int) p[0] - at);
            at = (int) (p[0] + p[1]);
        }
        d.write(apk, at, apk.length - at);
        d.close();
        return out.toByteArray();
    }

    private final byte[] same = noise(1, 900_000), old = noise(2, 50_000), changed = noise(3, 60_000), added = noise(4, 1_000);

    @Test
    public void theNewApkComesOutByteForByteAndOnlyWhatChangedIsFetched() throws Exception {
        File installed = tmp.newFile("base.apk"), out = new File(tmp.getRoot(), "new.apk");
        Files.write(installed.toPath(), zip(new ArrayList<>(), old, same));
        List<long[]> parts = new ArrayList<>();
        byte[] apk = zip(parts, changed, same, added, new byte[0]);
        List<long[]> asked = new ArrayList<>();
        long[] seen = new long[2];
        long bytes = ApkPatch.build(new ByteArrayInputStream(recipe(apk, parts)), installed, (from, to) -> {
            asked.add(new long[] { from, to });
            return new ByteArrayInputStream(apk, (int) from, (int) (to - from));
        }, out, 0.8, (done, total) -> { seen[0] = done; seen[1] = total; });
        assertArrayEquals(apk, Files.readAllBytes(out.toPath()));
        assertEquals(2, asked.size());
        assertEquals(changed.length + added.length, bytes);
        assertEquals(bytes, seen[0]);
        assertEquals(bytes, seen[1]);
    }

    @Test
    public void nothingIsFetchedWhenNearlyAllOfItIsNew() throws Exception {
        File installed = tmp.newFile("base.apk"), out = new File(tmp.getRoot(), "new.apk");
        Files.write(installed.toPath(), zip(new ArrayList<>(), old));
        List<long[]> parts = new ArrayList<>();
        byte[] apk = zip(parts, changed, same), r = recipe(apk, parts);
        IOException e = assertThrows(IOException.class, () -> ApkPatch.build(new ByteArrayInputStream(r), installed, (from, to) -> {
            throw new AssertionError("asked for a part");
        }, out, 0.8, null));
        assertTrue(e.getMessage().contains("new"));
    }

    @Test
    public void aShortDownloadOrAStrangeRecipeFails() throws Exception {
        File installed = tmp.newFile("base.apk"), out = new File(tmp.getRoot(), "new.apk");
        Files.write(installed.toPath(), zip(new ArrayList<>(), old, same));
        List<long[]> parts = new ArrayList<>();
        byte[] apk = zip(parts, changed, same), r = recipe(apk, parts);
        assertThrows(IOException.class, () -> ApkPatch.build(new ByteArrayInputStream(r), installed,
                (from, to) -> new ByteArrayInputStream(apk, 0, 10), out, 0.8, null));
        byte[] broken = new byte[] { 1, 2, 3 };
        assertThrows(IOException.class, () -> ApkPatch.build(new ByteArrayInputStream(broken), installed, null, out, 0.8, null));
    }
}
