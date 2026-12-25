"use client";

import { useParams } from "next/navigation";
import { DataState } from "@/components/admin/DataState";
import { formatBdt, formatDateTime } from "@/components/admin/format";
import { useAdminData } from "@/components/admin/hooks";
import { RentalPhotoPairs } from "@/components/admin/RentalPhotoPairs";
import { Details, Fact, PersonLink, Section } from "@/components/admin/Section";
import { Status } from "@/components/admin/Status";
import { Timeline } from "@/components/admin/Timeline";
import type { AdminRental } from "@/lib/api";

export default function AdminRentalPage() {
  const { id } = useParams<{ id: string }>();
  const details = useAdminData<AdminRental>(`rentals/${id}`);
  if (!details.data) return <DataState {...details} />;
  const { booking, rental, address, timeline } = details.data;
  const unit = rental.rentUnit === "DAILY" ? "day" : "hour";
  const count = (units: number) => `${units} ${unit}${units === 1 ? "" : "s"}`;

  return (
    <Details
      back={{ href: "/admin/bookings?type=rentals", label: "All rentals" }}
      title={rental.machineName}
      subtitle={`Rental ${booking.id}, ${booking.category}`}
      aside={
        <Section title="Status">
          <div className="px-4 pb-4">
            <p className="text-base font-medium">
              <Status value={booking.status} />
            </p>
            {rental.lateUnits > 0 && (
              <p className="mt-1 leading-5 text-amber-800">
                {rental.status === "IN_USE" ? "Overdue" : "Returned late"}, {count(rental.lateUnits)}
              </p>
            )}
          </div>
        </Section>
      }
    >
      <Section title="Rental">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 px-4 pb-4 xl:grid-cols-3">
          <Fact label="Renter">
            <PersonLink person={booking.customer} />
          </Fact>
          <Fact label="Owner">
            <PersonLink person={booking.provider} />
          </Fact>
          <Fact label="Place of the machine">{address ?? "None"}</Fact>
          <Fact label="From">{formatDateTime(booking.startAt)}</Fact>
          <Fact label="To">{formatDateTime(booking.endAt)}</Fact>
          <Fact label="Note">{rental.note ?? "None"}</Fact>
        </dl>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-t border-ink/10 px-4 py-4 xl:grid-cols-3">
          <Fact label="Rent">
            {formatBdt(rental.price)} for {count(rental.units)}
          </Fact>
          <Fact label="Listed rent">{formatBdt(rental.listedPrice)}</Fact>
          <Fact label="Operator">{rental.operatorFee === null ? "None" : `${formatBdt(rental.operatorFee)} per ${unit}`}</Fact>
          <Fact label="Late return">{rental.lateUnits ? count(rental.lateUnits) : "None"}</Fact>
          <Fact label="Rent for the extra time">{formatBdt(rental.lateFee)}</Fact>
          <Fact label="Late fine">{formatBdt(rental.lateFine)}</Fact>
        </dl>
      </Section>
      <Section title="Photos">
        <RentalPhotoPairs rentalId={booking.id} handover={rental.handoverPhotos} returned={rental.returnPhotos} />
      </Section>
      <Section title="Timeline">
        <Timeline createdAt={booking.createdAt} changes={timeline} />
      </Section>
    </Details>
  );
}
