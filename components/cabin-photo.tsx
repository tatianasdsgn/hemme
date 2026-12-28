import photos from "@/lib/photos.json";

type PhotoProps = {
  name: string;
  alt: string;
  sizes: string;
  className?: string;
  fill?: boolean;
  loading?: "lazy" | "eager";
  fetchPriority?: "high" | "low" | "auto";
};

/** Leave the JPEG visible as each scan arrives, including before onLoad. */
export function CabinPhoto({ name, fill, loading = "lazy", ...props }: PhotoProps) {
  const photo = photos[name as keyof typeof photos];
  const src = (w: number) => "/hemme/photos/" + name + "-" + w + ".jpg";
  const original = "/hemme/" + name + ".png";
  return (
    <img
      key={name}
      {...props}
      data-photo={fill ? "fill" : "inline"}
      width={photo?.width}
      height={photo?.height}
      loading={loading}
      decoding="async"
      style={photo && { backgroundImage: "url(data:image/jpeg;base64," + photo.preview + ")" }}
      srcSet={photo?.widths.map(w => src(w) + " " + w + "w").join(", ")}
      src={photo ? src(photo.width) : original}
      onError={event => {
        const image = event.currentTarget;
        if (!image.hasAttribute("srcset")) return;
        image.removeAttribute("srcset");
        image.src = original;
      }}
    />
  );
}
