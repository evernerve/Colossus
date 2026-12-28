package ch.duartesantos.opengym;

import java.io.BufferedInputStream;
import java.io.DataInputStream;
import java.io.EOFException;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.zip.GZIPInputStream;

/**
 * Builds the APK of a new release out of the one that is installed, so that an update downloads
 * only what changed (docs/COLOSSUS_UPDATES.md). An APK is a zip, and nearly all of it is exercise
 * animations that are the same in every release.
 *
 * The release carries a recipe next to its APK (scripts/android/apk-recipe.mjs): where the data of
 * each file sits in the new APK, and every byte in between (headers, padding, signature). Files the
 * installed APK has too are copied from it; the rest is fetched from the release's APK by range.
 * What comes out is byte for byte the release's APK: InstallPlugin checks its SHA-256 like that of
 * any other download, so a wrong copy is never installed.
 *
 * Plain Java, no Android types: tested on its own (src/testSideload).
 */
final class ApkPatch {
    static final String MAGIC = "colossus-recipe-1";
    /** Two missing pieces this close are fetched in one request, with what lies between them. */
    private static final int JOIN = 256 * 1024;
    private static final int MAX_ENTRIES = 200_000;

    /** Reads bytes [from, to) of the release's APK. */
    interface Source {
        InputStream open(long from, long to) throws IOException;
    }

    interface Progress {
        void at(long done, long total);
    }

    /** The data of one file in an APK, as it is stored there. */
    private static final class Part {
        final long at;
        final int size;
        final long key;

        Part(long at, int size, int crc) {
            this.at = at;
            this.size = size;
            this.key = ((long) crc << 32) | (size & 0xffffffffL);
        }
    }

    private final long apkSize;
    private final List<Part> parts = new ArrayList<>();
    private final DataInputStream rest;

    private ApkPatch(InputStream recipe) throws IOException {
        rest = new DataInputStream(new BufferedInputStream(new GZIPInputStream(recipe), 1 << 16));
        if (!MAGIC.equals(rest.readUTF())) throw new IOException("not a recipe this app knows");
        apkSize = rest.readLong();
        int n = rest.readInt();
        if (n < 0 || n > MAX_ENTRIES || apkSize <= 0 || apkSize > Integer.MAX_VALUE) throw new IOException("broken recipe");
        long end = 0;
        for (int i = 0; i < n; i++) {
            Part p = new Part(rest.readInt() & 0xffffffffL, rest.readInt(), rest.readInt());
            // In order and never over each other, or the pieces would not add up to one file.
            if (p.size < 0 || p.at < end || p.at + p.size > apkSize) throw new IOException("broken recipe");
            end = p.at + p.size;
            parts.add(p);
        }
    }

    /**
     * Writes the new APK to `out`. Returns how many bytes were downloaded for it.
     * `mostly`: gives up before downloading anything when more than this share of the APK is new.
     */
    static long build(InputStream recipe, File installed, Source source, File out, double mostly, Progress progress) throws IOException {
        ApkPatch r = new ApkPatch(recipe);
        try (RandomAccessFile from = new RandomAccessFile(installed, "r"); RandomAccessFile to = new RandomAccessFile(out, "rw")) {
            Map<Long, Part> have = new HashMap<>();
            for (Part p : partsOf(from)) have.put(p.key, p);
            List<long[]> missing = new ArrayList<>();
            long total = 0;
            for (Part p : r.parts) {
                if (p.size == 0 || have.containsKey(p.key)) continue;
                long[] last = missing.isEmpty() ? null : missing.get(missing.size() - 1);
                if (last != null && p.at - last[1] <= JOIN) {
                    total += p.at + p.size - last[1];
                    last[1] = p.at + p.size;
                } else {
                    missing.add(new long[] { p.at, p.at + p.size });
                    total += p.size;
                }
            }
            if (total > r.apkSize * mostly) throw new IOException("too much is new");
            to.setLength(r.apkSize);
            byte[] buf = new byte[1 << 16];
            // First what is on the phone already: a recipe that does not work out costs no download.
            long at = 0;
            for (Part p : r.parts) {
                copy(r.rest, to, at, p.at - at, buf, null);
                Part mine = have.get(p.key);
                if (mine != null) {
                    from.seek(mine.at);
                    to.seek(p.at);
                    for (int left = p.size; left > 0; ) {
                        int n = from.read(buf, 0, Math.min(buf.length, left));
                        if (n < 0) throw new EOFException();
                        to.write(buf, 0, n);
                        left -= n;
                    }
                }
                at = p.at + p.size;
            }
            copy(r.rest, to, at, r.apkSize - at, buf, null);
            long[] done = { 0, total };
            if (progress != null) progress.at(0, total);
            for (long[] m : missing) {
                try (InputStream in = source.open(m[0], m[1])) {
                    copy(in, to, m[0], m[1] - m[0], buf, n -> {
                        done[0] += n;
                        if (progress != null) progress.at(done[0], done[1]);
                    });
                }
            }
            return total;
        }
    }

    private interface Count {
        void add(int n);
    }

    private static void copy(InputStream in, RandomAccessFile to, long at, long size, byte[] buf, Count count) throws IOException {
        if (size == 0) return;
        to.seek(at);
        for (long left = size; left > 0; ) {
            int n = in.read(buf, 0, (int) Math.min(buf.length, left));
            if (n < 0) throw new EOFException("the download ended early");
            to.write(buf, 0, n);
            left -= n;
            if (count != null) count.add(n);
        }
    }

    /** Where the data of each file sits in an APK, from its central directory. */
    private static List<Part> partsOf(RandomAccessFile apk) throws IOException {
        long size = apk.length();
        byte[] tail = new byte[(int) Math.min(size, 65557)];
        apk.seek(size - tail.length);
        apk.readFully(tail);
        int e = tail.length - 22;
        while (e >= 0 && int4(tail, e) != 0x06054b50) e--;
        if (e < 0) throw new IOException("not an APK");
        int n = int2(tail, e + 10);
        long dirSize = int4(tail, e + 12) & 0xffffffffL, dirAt = int4(tail, e + 16) & 0xffffffffL;
        if (dirAt + dirSize > size || dirSize > 64 << 20) throw new IOException("not an APK");
        byte[] dir = new byte[(int) dirSize];
        apk.seek(dirAt);
        apk.readFully(dir);
        List<Part> out = new ArrayList<>(n);
        byte[] head = new byte[30];
        for (int p = 0, i = 0; i < n; i++) {
            if (p + 46 > dir.length || int4(dir, p) != 0x02014b50) throw new IOException("not an APK");
            int crc = int4(dir, p + 16), packed = int4(dir, p + 20);
            long local = int4(dir, p + 42) & 0xffffffffL;
            apk.seek(local);
            apk.readFully(head);
            out.add(new Part(local + 30 + int2(head, 26) + int2(head, 28), packed, crc));
            p += 46 + int2(dir, p + 28) + int2(dir, p + 30) + int2(dir, p + 32);
        }
        return out;
    }

    private static int int2(byte[] b, int i) {
        return (b[i] & 255) | (b[i + 1] & 255) << 8;
    }

    private static int int4(byte[] b, int i) {
        return int2(b, i) | int2(b, i + 2) << 16;
    }
}
