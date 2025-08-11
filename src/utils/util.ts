export async function fetchIPAndGeo() {
    try {
        const res = await fetch("https://ipwho.is/");
        const data = await res.json();
        return {
            remoteIP: data.ip || null,
            geo: data.city && data.country ? `${data.city}, ${data.country}` : null
        };
    } catch (err) {
        console.error("Failed to fetch IP/Geo:", err);
        return { remoteIP: null, geo: null };
    }
}
